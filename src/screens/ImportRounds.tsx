import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { Alert, Text, TextInput } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, H2, Screen } from '../components/ui';
import { createRound, listRounds, setHoleScore, setRoundState } from '../db';
import { listCourses, saveRoundPlan } from '../db/courses';
import { Course, coursePar, ratingFor } from '../domain/courses';
import { isZip, parseDelimited, parseXlsxSheets, pickBestSheet } from '../domain/importer';
import { roundsFromGrid, roundTemplateCsv } from '../domain/roundImport';
import { parseGolfigoPaste, ParsedRound, sameCourseName } from '../domain/golfigoPaste';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';

interface Item {
  r: ParsedRound;
  course: Course | null;
  /** why this round should not be imported, or null */
  blocked: 'holes' | 'missing' | 'team' | null;
  /** holes (1-based) where the page's par differs from the app's course; the round is then saved with scores only */
  parDiff: number[];
  duplicate: boolean;
  include: boolean;
  teeId: string | null;
}

const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Bring rounds in from Golfigo: copy the results text on the page, paste it here, check it, save. Nothing leaves the phone. */
export function ImportRounds() {
  const { c } = useTheme();
  const { t } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { params } = useRoute<RouteProp<RootStackParams, 'ImportRounds'>>();
  const { data: courses } = useLoad(listCourses);
  const [text, setText] = useState('');
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);

  const build = async (rounds: ParsedRound[]) => {
    const existing = await listRounds();
    setItems(
      rounds.map((r) => {
        const course = (courses ?? []).find((x) => sameCourseName(x.name, r.courseName)) ?? null;
        let blocked: Item['blocked'] = null;
        if (r.teamFormat) blocked = 'team';
        else if (r.gross.some((v) => v === null)) blocked = 'missing';
        else if (course && course.holes.length !== r.holes) blocked = 'holes';
        const parDiff = course && !blocked ? r.pars.flatMap((p, i) => (p !== null && p !== course.holes[i]?.par ? [i + 1] : [])) : [];
        const duplicate = existing.some((e) => dayOf(e.playedAt) === r.date && sameCourseName(e.course, course?.name ?? r.courseName));
        return { r, course, blocked, parDiff, duplicate, include: !blocked && !duplicate && parDiff.length === 0, teeId: null };
      }),
    );
  };

  const read = async (source: string = text) => build(parseGolfigoPaste(source));

  const importFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (/\.(pdf|png|jpe?g|heic)$/i.test(asset.name)) { Alert.alert(t('gimp.title'), t('course.importImage')); return; }
      if (/\.xls$/i.test(asset.name)) { Alert.alert(t('gimp.title'), t('imp.xlsError')); return; }
      const file = new File(asset.uri);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const grid = isZip(bytes) ? (() => { const sh = parseXlsxSheets(bytes); return sh.length ? sh[pickBestSheet(sh)].rows : []; })() : parseDelimited(await file.text());
      const r = roundsFromGrid(grid);
      if ('error' in r) { Alert.alert(t('gimp.title'), t(`gimp.fileErr.${r.error}`)); return; }
      await build(r.rounds);
    } catch (e) {
      console.warn('round file import failed', e);
      Alert.alert(t('gimp.title'), t('imp.readError'));
    }
  };

  const shareTemplate = async () => {
    try {
      const f = new File(Paths.cache, 'golf-rounds-template.csv');
      if (f.exists) f.delete();
      f.create();
      f.write(roundTemplateCsv());
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', dialogTitle: t('gimp.templateTitle') });
      else Alert.alert(t('gimp.title'), t('bak.noShare'));
    } catch (e) {
      console.warn('template failed', e);
      Alert.alert(t('gimp.title'), t('review.exportFail'));
    }
  };

  // text handed over by the Golfigo login window: show it and read it at once
  const handed = params?.text;
  useEffect(() => {
    if (handed && courses) { setText(handed); read(handed); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handed, courses]);

  const patch = (i: number, p: Partial<Item>) => setItems((xs) => xs && xs.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const chosen = (items ?? []).filter((x) => x.include && !x.blocked);

  const save = async () => {
    setBusy(true);
    try {
      for (const it of chosen) {
        // a round whose pars differ from the app's course is not linked to it: scores only, par from the page
        const { r } = it;
        const course = it.parDiff.length ? null : it.course;
        const [y, m, d] = r.date.split('-').map(Number);
        const id = await createRound({
          course: course ? course.name : r.courseName,
          playedAt: new Date(y, m - 1, d, 12, 0, 0).toISOString(),
          holes: r.holes,
          parTotal: course ? coursePar(course) : r.pars.every((p) => p !== null) ? (r.pars as number[]).reduce((a, b) => a + b, 0) : 0,
          kind: 'competition',
        });
        for (let h = 1; h <= r.holes; h++) await setHoleScore(id, h, r.gross[h - 1] as number);
        const tee = course?.tees.find((x) => x.id === it.teeId);
        if (course && tee) {
          const gender = ratingFor(tee, 'men') ? 'men' : tee.ratings[0]?.gender ?? 'men';
          await saveRoundPlan(id, { courseId: course.id, teeId: tee.id, gender });
        }
        await setRoundState(id, 'done');
      }
      Alert.alert(t('gimp.doneTitle'), t('gimp.doneBody', { n: chosen.length }), [{ text: t('common.ok'), onPress: () => nav.goBack() }]);
    } catch (e) {
      console.warn('round import failed', e);
      Alert.alert(t('gimp.title'), t('gimp.fail'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Button label={t('gimp.login')} onPress={() => nav.navigate('GolfigoWeb')} />
      <Body muted>{t('gimp.loginNote')}</Body>
      <Button label={t('gimp.file')} variant="secondary" onPress={importFile} />
      <Body muted>{t('gimp.fileNote')}</Body>
      <Button label={t('gimp.template')} variant="secondary" onPress={shareTemplate} />
      <Body muted>{t('gimp.how')}</Body>
      <TextInput
        value={text}
        onChangeText={(v) => { setText(v); setItems(null); }}
        multiline
        placeholder={t('gimp.ph')}
        placeholderTextColor={c.muted}
        style={{ minHeight: 140, maxHeight: 260, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, fontSize: 15, color: c.text, backgroundColor: c.cardAlt, textAlignVertical: 'top' }}
      />
      <Button label={t('gimp.read')} variant="secondary" onPress={() => read()} disabled={!text.trim() || !courses} />
      {items && items.length === 0 && <Card><Body>{t('gimp.none')}</Body></Card>}
      {items?.map((it, i) => {
        const total = it.r.gross.reduce<number>((a, v) => a + (v ?? 0), 0);
        const par = it.r.pars.every((p) => p !== null) ? (it.r.pars as number[]).reduce((a, b) => a + b, 0) : null;
        return (
          <Card key={`${it.r.label}-${it.r.date}-${i}`}>
            <H2>{it.r.label} · {it.r.date}</H2>
            <Body>{it.course ? it.course.name : it.r.courseName}</Body>
            {it.r.competition ? <Body muted style={{ fontSize: 13 }}>{it.r.competition}</Body> : null}
            <Body style={{ fontWeight: '800' }}>
              {t('gimp.total', { gross: total, holes: it.r.holes })}{par !== null ? ` · ${t('gimp.par', { par })}` : ''}
            </Body>
            {!it.course && <Body muted>{t('gimp.noCourse')}</Body>}
            {it.r.warnings.includes('sums') && <Text style={{ color: c.bad, fontWeight: '700' }}>{t('gimp.warnSums')}</Text>}
            {it.parDiff.length > 0 && it.course && (
              <>
                <Text style={{ color: c.bad, fontWeight: '700' }}>{t('gimp.parDiff', { holes: it.parDiff.join(', ') })}</Text>
                <Body muted style={{ fontSize: 12 }}>{t('gimp.parPage')}: {it.r.pars.map((p) => p ?? '-').join(' ')}</Body>
                <Body muted style={{ fontSize: 12 }}>{t('gimp.parApp')}: {it.course.holes.map((h) => h.par).join(' ')}</Body>
              </>
            )}
            {it.blocked && <Text style={{ color: c.bad, fontWeight: '700' }}>{t(`gimp.block.${it.blocked}`, { format: it.r.teamFormat ?? '' })}</Text>}
            {it.duplicate && <Body muted>{t('gimp.duplicate')}</Body>}
            {it.course && !it.blocked && it.parDiff.length === 0 && (
              <>
                <Body muted>{t('gimp.tee')}</Body>
                <ChipRow>
                  <Chip label={t('gimp.teeUnknown')} selected={it.teeId === null} onPress={() => patch(i, { teeId: null })} />
                  {it.course.tees.map((x) => (
                    <Chip key={x.id} label={t(`tee.${x.color}`)} selected={it.teeId === x.id} onPress={() => patch(i, { teeId: x.id })} />
                  ))}
                </ChipRow>
              </>
            )}
            {!it.blocked && <Chip label={it.include ? t('gimp.willImport') : t('gimp.skip')} selected={it.include} onPress={() => patch(i, { include: !it.include })} />}
          </Card>
        );
      })}
      {items && items.length > 0 && <Body muted style={{ fontSize: 12 }}>{t('gimp.note')}</Body>}
      {chosen.length > 0 && <Button label={t('gimp.save', { n: chosen.length })} onPress={save} disabled={busy} />}
    </Screen>
  );
}

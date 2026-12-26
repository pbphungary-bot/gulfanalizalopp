import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { SwipeCards, SwipeDeleteRow } from '../components/Swipe';
import { Body, Button, Card, Chip, ChipRow, Field, H1, H2, Row, Screen, Select } from '../components/ui';
import { createRound, deleteRound, getProfile, getRoundState, holeScores, listRounds, setRoundState, shotsForRound } from '../db';
import { listCourses, saveRoundPlan } from '../db/courses';
import { Course, courseCountry, courseHandicap, coursePar, Gender, ratingFor, teeLength } from '../domain/courses';
import { parseRoundDate, todayText } from '../domain/dateInput';
import { totalStrokes } from '../domain/stats';
import type { Round } from '../domain/types';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';

const MANUAL = '__manual';
const ADD = '__add';

export function Play() {
  const { c } = useTheme();
  const { t, date, len } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const [course, setCourse] = useState('');
  const [holes, setHoles] = useState<9 | 18>(18);
  const [kind, setKind] = useState<Round['kind']>('practice');
  const [dateText, setDateText] = useState(todayText());
  const [country, setCountry] = useState('HU');
  const [courseId, setCourseId] = useState<string | null>(null);
  const [teeId, setTeeId] = useState<string | null>(null);
  const [gender, setGender] = useState<Gender>('men');
  const [openIdx, setOpenIdx] = useState(0);
  const { data: rounds, reload } = useLoad(async () => {
    const rs = await listRounds();
    return Promise.all(
      rs.map(async (r) => {
        const [shots, sc] = await Promise.all([shotsForRound(r.id), holeScores(r.id)]);
        const last = shots[shots.length - 1];
        let hole = last ? (last.endLie === 'holed' ? last.hole + 1 : last.hole) : 1;
        if (Object.keys(sc).length > 0) {
          hole = r.holes;
          for (let h = 1; h <= r.holes; h++) if (sc[h] === undefined) { hole = h; break; }
        }
        return {
          r,
          score: totalStrokes(sc, shots),
          state: await getRoundState(r.id),
          hole,
          scored: Object.keys(sc).length,
        };
      }),
    );
  });
  const { data: courses } = useLoad(listCourses);
  const { data: profile } = useLoad(getProfile);

  const countries = Array.from(new Set((courses ?? []).map(courseCountry)));
  const countryName = (code: string) => {
    const k = `country.${code}`;
    const name = t(k);
    return name === k ? code : name;
  };
  const inCountry = (courses ?? []).filter((x) => courseCountry(x) === country);
  const picked: Course | undefined = courses?.find((x) => x.id === courseId);
  const manual = courseId === MANUAL;
  const tee = picked?.tees.find((x) => x.id === teeId) ?? picked?.tees[0];
  const genders = (tee?.ratings.map((r) => r.gender) ?? []) as Gender[];
  const effGender: Gender = genders.includes(gender) ? gender : genders[0] ?? 'men';
  const rating = tee ? ratingFor(tee, effGender) : undefined;
  const openRounds = (rounds ?? []).filter((x) => x.state === 'open');
  const doneRounds = (rounds ?? []).filter((x) => x.state !== 'open');

  const start = async () => {
    const when = parseRoundDate(dateText);
    if (!when) {
      Alert.alert(t('play.dateBadTitle'), t('play.dateBadBody'));
      return;
    }
    const id = await createRound({
      course: picked ? picked.name : course.trim() || t('play.unnamed'),
      playedAt: when,
      holes: picked ? picked.holes.length : holes,
      parTotal: picked ? coursePar(picked) : 0,
      kind,
    });
    await setRoundState(id, 'open');
    if (picked && tee) await saveRoundPlan(id, { courseId: picked.id, teeId: tee.id, gender: effGender });
    nav.navigate('Round', { roundId: id });
  };

  const openRoundRow = (r: Round, state: string | null | undefined) =>
    state === 'open' ? nav.navigate('Round', { roundId: r.id }) : nav.navigate('RoundReview', { roundId: r.id });

  const confirmDelete = (r: Round) =>
    Alert.alert(t('review.deleteTitle'), `${r.course}\n${t('review.deleteBody')}`, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => { await deleteRound(r.id); setOpenIdx(0); reload(); } },
    ]);

  return (
    <Screen>
      <H1>{t('play.title')}</H1>

      {openRounds.length > 0 && (
        <>
          <H2>{t('play.openTitle')}</H2>
          <SwipeCards onIndex={setOpenIdx}>
            {openRounds.map(({ r, hole, scored, score }) => (
              <Card key={r.id} style={{ borderColor: c.accent }}>
                <Body style={{ fontWeight: '700' }}>{r.course}</Body>
                <Body muted>{date(r.playedAt)}</Body>
                <Body>{t('play.holesScored', { n: scored, total: r.holes })}{score > 0 ? ` \u00b7 ${score}` : ''}</Body>
                {scored < r.holes && <Body muted>{t('play.inProgress', { n: hole })}</Body>}
                <Button label={scored >= r.holes ? t('round.finishRound') : t('play.continue')} onPress={() => nav.navigate('Round', { roundId: r.id })} />
              </Card>
            ))}
          </SwipeCards>
          {openRounds.length > 1 && <Body muted style={{ fontSize: 12 }}>{t('play.swipeHint', { i: Math.min(openIdx, openRounds.length - 1) + 1, n: openRounds.length })}</Body>}
        </>
      )}

      <Card>
        <H2>{t('play.new')}</H2>
        <Select
          label={t('country.label')}
          valueLabel={countryName(country)}
          placeholder={t('country.label')}
          options={countries.map((code) => ({ key: code, label: countryName(code) }))}
          selectedKey={country}
          onSelect={(code) => { setCountry(code); setCourseId(null); setTeeId(null); }}
          emptyText={t('select.none')}
          closeLabel={t('select.close')}
        />
        <Select
          label={t('course.pick')}
          valueLabel={picked ? picked.name : manual ? t('course.manual') : undefined}
          placeholder={t('course.choose')}
          options={[...inCountry.map((x) => ({ key: x.id, label: x.name })), { key: MANUAL, label: t('course.manual') }, { key: ADD, label: t('course.notListed') }]}
          selectedKey={courseId}
          onSelect={(id) => {
            if (id === ADD) { nav.navigate('AddCourse'); return; } // not in the list: go and add it
            setCourseId(id); setTeeId(null);
          }}
          searchable
          searchPlaceholder={t('select.search')}
          emptyText={t('select.none')}
          closeLabel={t('select.close')}
        />
        <Pressable accessibilityRole="button" onPress={() => nav.navigate('AddCourse')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: c.accent, fontWeight: '700', fontSize: 16, textDecorationLine: 'underline' }}>{t('course.cantFind')}</Text>
        </Pressable>
        {picked && tee && (
          <>
            <Body muted>{t('course.tee')}</Body>
            <ChipRow>
              {picked.tees.map((x) => (
                <Chip key={x.id} label={`${t(`tee.${x.color}`)} · ${len(teeLength(x))}`} selected={tee.id === x.id} onPress={() => setTeeId(x.id)} />
              ))}
            </ChipRow>
            {genders.length > 1 && (
              <>
                <Body muted>{t('course.gender')}</Body>
                <ChipRow>
                  {genders.map((g) => (
                    <Chip key={g} label={t(`gender.${g}`)} selected={effGender === g} onPress={() => setGender(g)} />
                  ))}
                </ChipRow>
              </>
            )}
            {rating && (
              <>
                <Body>{t('course.teeInfo', { par: coursePar(picked), len: len(teeLength(tee)) })} {'·'} {t('course.rating', { cr: { n: rating.cr, d: 1 }, sr: rating.sr })}</Body>
                {profile && <Body muted>{t('course.hcp', { n: courseHandicap(profile.handicap, rating, coursePar(picked), picked.holes.length) })}</Body>}
              </>
            )}
            {!picked.builtin && (
              <Button label={t('course.edit')} variant="secondary" onPress={() => nav.navigate('AddCourse', { courseId: picked.id })} />
            )}
          </>
        )}
        {manual && <Field label={t('play.course')} value={course} onChangeText={setCourse} placeholder={t('play.coursePh')} />}
        <ChipRow>
          {manual && (
            <>
              <Chip label={t('play.h18')} selected={holes === 18} onPress={() => setHoles(18)} />
              <Chip label={t('play.h9')} selected={holes === 9} onPress={() => setHoles(9)} />
            </>
          )}
          <Chip label={t('play.kind.practice')} selected={kind === 'practice'} onPress={() => setKind('practice')} />
          <Chip label={t('play.kind.competition')} selected={kind === 'competition'} onPress={() => setKind('competition')} />
        </ChipRow>
        <Field label={t('play.date')} value={dateText} onChangeText={setDateText} placeholder={todayText()} />
        <Body muted style={{ fontSize: 12 }}>{t('play.dateHint')}</Body>
        <Button label={t('warmup.open')} variant="secondary" onPress={() => nav.navigate('WarmUp')} />
        <Button label={t('play.start')} onPress={start} disabled={!picked && !manual} />
      </Card>

      <Button label={t('gimp.open')} variant="secondary" onPress={() => nav.navigate('ImportRounds')} />

      {doneRounds.length > 0 && <H2>{t('play.past')}</H2>}
      {doneRounds.length > 0 && <Body muted style={{ fontSize: 12 }}>{t('play.swipeDelete')}</Body>}
      {doneRounds.map(({ r, score, state }) => (
        <SwipeDeleteRow key={r.id} label={t('common.delete')} onDelete={() => confirmDelete(r)}>
          <Pressable onPress={() => openRoundRow(r, state)} accessibilityRole="button">
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <Body style={{ fontWeight: '700', flex: 1 }}>{r.course}</Body>
                <Text style={{ fontWeight: '800', fontSize: 20, color: c.accent }}>{score || '\u2013'}</Text>
              </Row>
              <Body muted>{t('play.meta', { date: date(r.playedAt), holes: r.holes, kind: t(`play.kind.${r.kind}`) })}</Body>
            </Card>
          </Pressable>
        </SwipeDeleteRow>
      ))}
    </Screen>
  );
}

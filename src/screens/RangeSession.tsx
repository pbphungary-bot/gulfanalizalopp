import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, Field, H2, Row, Screen } from '../components/ui';
import { deleteRangeSession, deleteRangeShot, getRangeSession, rangeShotsFor, setRangeShotExcluded, updateRangeSession } from '../db/range';
import { parseDateInput, toDateInput } from '../domain/clubNumbers';
import { clubGaps, ClubReport, CompareMetric, compareGroups, rangeReport, RangeShot, smashOf } from '../domain/range';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { speedFromKmh } from '../domain/units';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';
import { RangeEntry } from './RangeEntry';
import { RangeImport } from './RangeImport';

const NO_GROUP = '';

function Line({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Body muted>{label}</Body>
      <Body style={{ fontWeight: '700' }}>{value}</Body>
    </Row>
  );
}

function ClubCard({ r }: { r: ClubReport }) {
  const { t, num, len, speed, lenNum, unitLong } = useI18n();
  const deg = (n: number | null) => (n === null ? '–' : `${n > 0 ? '+' : ''}${num(n, 1)}°`);
  const side = (n: number | null) => (n === null ? '–' : `${n < 0 ? t('rg.left') : t('rg.right')} ${num(Math.abs(lenNum(n)), 1)} ${unitLong}`);
  return (
    <Card>
      <H2>{r.club} <Body muted>({t('rg.shotsN', { n: r.n })}{r.excluded ? `, ${t('rg.setAside', { n: r.excluded })}` : ''})</Body></H2>
      <Line label={t('rg.carryAvg')} value={len(r.carryMean)} />
      <Line label={t('rg.carryMedian')} value={len(r.carryMedian)} />
      <Line label={t('rg.carryRange')} value={`${len(r.carryMin)} – ${len(r.carryMax)}`} />
      <Line label={t('rg.longShort')} value={r.carrySd === null ? '–' : `± ${num(lenNum(r.carrySd), 1)} ${unitLong}`} />
      <Line label={t('rg.sideBias')} value={side(r.sideMean)} />
      <Line label={t('rg.leftRight')} value={r.sideSd === null ? '–' : `± ${num(lenNum(r.sideSd), 1)} ${unitLong}`} />
      {r.totalMean !== null && <Line label={t('rg.totalAvg')} value={len(r.totalMean)} />}
      {r.smash !== null && <Line label={t('rg.smash')} value={num(r.smash, 2)} />}
      {r.clubSpeedKmh !== null && <Line label={t('rg.clubSpeed')} value={speed(r.clubSpeedKmh)} />}
      {r.ballSpeedKmh !== null && <Line label={t('rg.ballSpeed')} value={speed(r.ballSpeedKmh)} />}
      {r.path !== null && <Line label={t('rg.path')} value={deg(r.path)} />}
      {r.face !== null && <Line label={t('rg.face')} value={deg(r.face)} />}
      {r.faceToPath !== null && <Line label={t('rg.faceToPath')} value={deg(r.faceToPath)} />}
      {r.backspin !== null && <Line label={t('rg.backspin')} value={`${Math.round(r.backspin)} rpm`} />}
      {r.sidespin !== null && <Line label={t('rg.sidespin')} value={`${Math.round(r.sidespin)} rpm`} />}
      {r.launch !== null && <Line label={t('rg.launch')} value={deg(r.launch)} />}
    </Card>
  );
}

function Compare({ shots }: { shots: RangeShot[] }) {
  const { t, num, lenNum, unitLong, system, speed } = useI18n();
  const groups = useMemo(() => [...new Set(shots.filter((s) => !s.excluded).map((s) => s.group))], [shots]);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [club, setClub] = useState<string | null>(null);
  const clubs = useMemo(() => [...new Set(shots.map((s) => s.club))], [shots]);
  if (groups.length < 2) return null;
  const name = (g: string) => (g === NO_GROUP ? t('rg.noGroup') : g);
  const cmp = a !== null && b !== null && a !== b ? compareGroups(shots, club, a, b) : null;
  const fmt = (m: CompareMetric, n: number | null): string => {
    if (n === null) return '–';
    switch (m) {
      case 'carry': case 'side': return `${num(lenNum(n), 1)} ${unitLong}`;
      case 'smash': return num(n, 2);
      case 'clubSpeed': return speed(n);
      case 'path': case 'face': case 'launch': return `${num(n, 1)}°`;
      case 'backspin': return `${Math.round(n)} rpm`;
    }
  };
  return (
    <Card>
      <H2>{t('rg.compareTitle')}</H2>
      <Body muted>{t('rg.compareHint')}</Body>
      <Body>{t('rg.groupA')}</Body>
      <ChipRow>{groups.map((g) => <Chip key={g} label={name(g)} selected={a === g} onPress={() => setA(g)} />)}</ChipRow>
      <Body>{t('rg.groupB')}</Body>
      <ChipRow>{groups.map((g) => <Chip key={g} label={name(g)} selected={b === g} onPress={() => setB(g)} />)}</ChipRow>
      <Body>{t('rg.clubFilter')}</Body>
      <ChipRow>
        <Chip label={t('rg.allClubs')} selected={club === null} onPress={() => setClub(null)} />
        {clubs.map((c) => <Chip key={c} label={c} selected={club === c} onPress={() => setClub(c)} />)}
      </ChipRow>
      {cmp && (
        <>
          <Body muted>{t('rg.counts', { a: cmp.countA, b: cmp.countB })}</Body>
          {cmp.small && <Body style={{ fontSize: 13 }}>{t('rg.smallSample')}</Body>}
          {cmp.rows.map((r) => (
            <Row key={r.metric} style={{ justifyContent: 'space-between' }}>
              <Body muted style={{ flex: 1 }}>{t(`rg.m.${r.metric}`)}</Body>
              <Body style={{ fontSize: 13 }}>{fmt(r.metric, r.a)} → {fmt(r.metric, r.b)}</Body>
              <Body style={{ fontWeight: '800', width: 70, textAlign: 'right' }}>
                {r.diff === null ? '–' : `${r.diff > 0 ? '+' : ''}${r.metric === 'smash' ? num(r.diff, 2) : r.metric === 'carry' || r.metric === 'side' ? num(lenNum(r.diff), 1) : r.metric === 'clubSpeed' ? num(speedFromKmh(r.diff, system), 1) : num(r.diff, 1)}`}
              </Body>
            </Row>
          ))}
        </>
      )}
    </Card>
  );
}

export function RangeSessionScreen() {
  const { c } = useTheme();
  const { t, len, date, lenNum, unitLong, num, speed } = useI18n();
  const route = useRoute<RouteProp<RootStackParams, 'RangeSession'>>();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const id = route.params.sessionId;
  const { data, reload } = useLoad(async () => ({ session: await getRangeSession(id), shots: await rangeShotsFor(id) }), [id]);
  const [goal, setGoal] = useState('');
  const [notes, setNotes] = useState('');
  const [showShots, setShowShots] = useState(false);
  const [dateText, setDateText] = useState('');
  const [adding, setAdding] = useState<null | 'entry' | 'import'>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  useEffect(() => { if (data?.session) { setGoal(data.session.goal); setNotes(data.session.notes); setDateText(toDateInput(data.session.date)); if (data.shots.length === 0) setAdding('entry'); } }, [data?.session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data?.session) return <Screen><Body muted>…</Body></Screen>;
  const shots = data.shots;
  const report = rangeReport(shots);
  const gaps = clubGaps(report);

  const remove = () =>
    Alert.alert(t('rg.delTitle'), t('rg.delBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => { await deleteRangeSession(id); nav.goBack(); } },
    ]);

  return (
    <Screen>
      <Card>
        <H2>{t('rg.sessionOn', { date: date(data.session.date) })}</H2>
        <Field label={t('rg.goal')} value={goal} onChangeText={setGoal} placeholder={t('rg.goalPlaceholder')} />
        <Field label={t('rg.dateLabel')} value={dateText} onChangeText={setDateText} placeholder="2026-12-13" />
        <Field label={t('rg.notes')} value={notes} onChangeText={setNotes} />
        <Button
          label={t('rg.saveInfo')}
          variant="secondary"
          onPress={async () => {
            const iso = parseDateInput(dateText);
            if (!iso) { Alert.alert(t('rg.dateLabel'), t('rg.dateBad')); return; }
            await updateRangeSession(id, goal.trim(), notes.trim(), iso);
            reload();
          }}
        />
      </Card>

      {report.length === 0 ? (
        <Card><Body muted>{t('rg.empty')}</Body></Card>
      ) : (
        <>
          <Card>
            <H2>{t('rg.summaryTitle')}</H2>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body muted style={{ flex: 1, fontSize: 12 }}>{t('train.h.club')}</Body>
              <Body muted style={{ flex: 0.8, fontSize: 12, textAlign: 'right' }}>{t('rg.h.shots')}</Body>
              <Body muted style={{ flex: 1.2, fontSize: 12, textAlign: 'right' }}>{`${t('rg.m.carry')} (${unitLong})`}</Body>
              <Body muted style={{ flex: 1.2, fontSize: 12, textAlign: 'right' }}>{t('rg.h.side')}</Body>
              <Body muted style={{ flex: 1, fontSize: 12, textAlign: 'right' }}>{t('rg.m.smash')}</Body>
            </Row>
            {report.map((r) => (
              <View key={r.club}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setExpanded(expanded === r.club ? null : r.club)}
                  style={{ minHeight: 44, justifyContent: 'center', borderTopWidth: 1, borderTopColor: c.line }}
                >
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ flex: 1, fontWeight: '800', color: c.text }}>{r.club}</Text>
                    <Text style={{ flex: 0.8, textAlign: 'right', color: c.muted }}>{r.n}{r.excluded ? `/${r.n + r.excluded}` : ''}</Text>
                    <Text style={{ flex: 1.2, textAlign: 'right', color: c.text, fontWeight: '700' }}>{num(lenNum(r.carryMedian), 0)}</Text>
                    <Text style={{ flex: 1.2, textAlign: 'right', color: c.muted }}>
                      {r.sideMean === null ? '\u2013' : `${r.sideMean < 0 ? t('rg.left') : t('rg.right')} ${num(Math.abs(lenNum(r.sideMean)), 0)}`}
                    </Text>
                    <Text style={{ flex: 1, textAlign: 'right', color: c.muted }}>{r.smash === null ? '\u2013' : num(r.smash, 2)}</Text>
                  </Row>
                </Pressable>
                {expanded === r.club && <ClubCard r={r} />}
              </View>
            ))}
            <Body muted style={{ fontSize: 12 }}>{t('rg.tapClubDetail')}</Body>
          </Card>
          {gaps.length > 0 && (
            <Card>
              <H2>{t('rg.gapsTitle')}</H2>
              {gaps.map((g) => (
                <Row key={g.from} style={{ justifyContent: 'space-between' }}>
                  <Body>{g.from} → {g.to}</Body>
                  <Body style={{ fontWeight: '800', color: g.metres < 0 ? c.bad : c.text }}>{g.metres < 0 ? t('rg.reversed') : `${num(lenNum(g.metres), 0)} ${unitLong}`}</Body>
                </Row>
              ))}
              <Body muted style={{ fontSize: 12 }}>{t('rg.gapsNote')}</Body>
            </Card>
          )}
          <Compare shots={shots} />
          <Card>
            <H2>{t('rg.shotsTitle')}</H2>
            <Chip label={t(showShots ? 'rg.hideShots' : 'rg.showShots', { n: shots.length })} selected={showShots} onPress={() => setShowShots(!showShots)} />
            {showShots && (
              <>
                <Body muted style={{ fontSize: 12 }}>{t('rg.shotsHint')}</Body>
                {shots.map((s) => (
                  <Pressable
                    key={s.id} accessibilityRole="button"
                    onPress={async () => { await setRangeShotExcluded(s.id as number, !s.excluded); reload(); }}
                    onLongPress={() => Alert.alert(t('rg.delShotTitle'), '', [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('common.delete'), style: 'destructive', onPress: async () => { await deleteRangeShot(s.id as number); reload(); } },
                    ])}
                    style={{ minHeight: 44, justifyContent: 'center', opacity: s.excluded ? 0.4 : 1 }}
                  >
                    <Text style={{ color: c.text, textDecorationLine: s.excluded ? 'line-through' : 'none' }}>
                      {s.club} · {len(s.carryM)}
                      {s.sideM !== null ? ` · ${s.sideM < 0 ? t('rg.left') : t('rg.right')} ${num(Math.abs(lenNum(s.sideM)), 1)}` : ''}
                      {smashOf(s) !== null ? ` · ${num(smashOf(s) as number, 2)}` : ''}
                      {s.clubSpeedKmh !== null ? ` · ${speed(s.clubSpeedKmh)}` : ''}
                      {s.group ? ` · ${s.group}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </>
            )}
          </Card>
        </>
      )}
      <Card>
        <H2>{t('rg.entryTitle')}</H2>
        <Row style={{ gap: 8 }}>
          <Button flex label={t('rg.addShotsBtn')} variant={adding === 'entry' ? 'primary' : 'secondary'} onPress={() => setAdding(adding === 'entry' ? null : 'entry')} />
          <Button flex label={t('rg.importBtn')} variant={adding === 'import' ? 'primary' : 'secondary'} onPress={() => setAdding(adding === 'import' ? null : 'import')} />
        </Row>
      </Card>
      {adding === 'entry' && <RangeEntry sessionId={id} onSaved={reload} />}
      {adding === 'import' && <RangeImport sessionId={id} onSaved={reload} />}
      <Button label={t('rg.deleteSession')} variant="danger" onPress={remove} />
    </Screen>
  );
}

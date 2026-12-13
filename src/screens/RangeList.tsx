import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, H2, Row } from '../components/ui';
import { createRangeSession, listRangeSessions, rangeSessionsWithShots } from '../db/range';
import { rangeTrends, TREND_METRICS, TREND_RULES, TrendMetric } from '../domain/range';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useLoad } from '../useLoad';

/** Week-by-week averages of path, face, smash and carry for one club, across all range sessions. */
function RangeTrends() {
  const { t, num, date, lenNum, unitLong } = useI18n();
  const { data } = useLoad(rangeSessionsWithShots);
  const trends = useMemo(() => rangeTrends(data ?? []), [data]);
  const [pick, setPick] = useState<string | null>(null);
  const tr = trends.find((x) => x.club === pick) ?? trends[0];
  const fmt = (m: TrendMetric, n: number) =>
    m === 'smash' ? num(n, 2) : m === 'carry' ? num(lenNum(n), 0) : `${n > 0 ? '+' : ''}${num(n, 1)}°`;
  const cell = (m: TrendMetric, w: { values: Record<TrendMetric, number | null>; n: Record<TrendMetric, number> }) =>
    w.values[m] === null ? '–' : `${fmt(m, w.values[m] as number)}${w.n[m] < TREND_RULES.thinBelow ? '*' : ''}`;
  const head = (m: TrendMetric) => (m === 'carry' ? `${t('rg.m.carry')} (${unitLong})` : t(`rg.m.${m}`));
  if (!data) return null;
  return (
    <Card>
      <H2>{t('rg.trendTitle')}</H2>
      {!tr ? (
        <Body muted>{t('rg.trendNeed', { n: TREND_RULES.minShots })}</Body>
      ) : (
        <>
          <Body muted>{t('rg.trendIntro')}</Body>
          <ChipRow>
            {trends.map((x) => <Chip key={x.club} label={x.club} selected={x.club === tr.club} onPress={() => setPick(x.club)} />)}
          </ChipRow>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body muted style={{ flex: 2 }}> </Body>
            {TREND_METRICS.map((m) => <Body key={m} muted style={{ flex: 1.2, fontSize: 12, textAlign: 'right' }}>{head(m)}</Body>)}
          </Row>
          {tr.weeks.map((w) => (
            <Row key={w.weekStart} style={{ justifyContent: 'space-between' }}>
              <Body style={{ flex: 2, fontSize: 13 }}>{date(`${w.weekStart}T12:00:00`)} · {t('rg.trendShots', { n: w.shots })}</Body>
              {TREND_METRICS.map((m) => <Body key={m} style={{ flex: 1.2, textAlign: 'right' }}>{cell(m, w)}</Body>)}
            </Row>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ flex: 2, fontWeight: '700', fontSize: 13 }}>{t('rg.trendChange')}</Body>
            {TREND_METRICS.map((m) => (
              <Body key={m} style={{ flex: 1.2, textAlign: 'right', fontWeight: '700' }}>
                {tr.change[m] === null ? '–' : m === 'carry' ? `${tr.change[m]! > 0 ? '+' : ''}${num(lenNum(tr.change[m]!), 0)}` : fmt(m, tr.change[m]!)}
              </Body>
            ))}
          </Row>
          <Body muted style={{ fontSize: 12 }}>{t('rg.trendThin', { n: TREND_RULES.thinBelow })}</Body>
          <Body muted style={{ fontSize: 12 }}>{t('rg.trendNote')}</Body>
        </>
      )}
    </Card>
  );
}

/** My Game > Range: every range session as a record, newest first. */
export function RangeList() {
  const { t, tn, date } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { data } = useLoad(listRangeSessions);
  const start = async () => {
    const id = await createRangeSession({ date: new Date().toISOString(), goal: '', notes: '' });
    nav.navigate('RangeSession', { sessionId: id });
  };
  return (
    <>
      <Button label={t('rg.new')} onPress={start} />
      <RangeTrends />
      {data && data.length === 0 && <Card><Body muted>{t('rg.none')}</Body></Card>}
      {data?.map((s) => (
        <Pressable key={s.id} accessibilityRole="button" onPress={() => nav.navigate('RangeSession', { sessionId: s.id })}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <H2>{date(s.date)}</H2>
              <Body muted>{tn('rg.shotsCount', s.shots)}</Body>
            </Row>
            {!!s.goal && <Body>{s.goal}</Body>}
            {s.clubs.length > 0 && <Body muted>{s.clubs.join(', ')}</Body>}
          </Card>
        </Pressable>
      ))}
    </>
  );
}

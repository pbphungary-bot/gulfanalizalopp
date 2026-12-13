import React, { useMemo, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Body, Card, H2, Row } from '../components/ui';
import { listClubDistances } from '../db/clubs';
import { allRangeShots, rangeSessionsWithShots } from '../db/range';
import { clubNumbers } from '../domain/clubNumbers';
import { rangeReport, rangeTrends, TREND_METRICS, TREND_RULES, TrendMetric } from '../domain/range';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';
import { ClubDistances } from './ClubDistances';

/**
 * Training plan > Range > Clubs: your numbers per club (range medians, else saved distances), a weekly trend for
 * the club you tap, and below that the saved distances you enter or import.
 */
export function ClubsOverview() {
  const { c } = useTheme();
  const { t, num, date, lenNum, unitLong } = useI18n();
  const { data } = useLoad(async () => {
    const [shots, saved, sessions] = await Promise.all([allRangeShots(), listClubDistances(), rangeSessionsWithShots()]);
    return { rows: clubNumbers(rangeReport(shots), saved), trends: rangeTrends(sessions) };
  });
  const [pick, setPick] = useState<string | null>(null);
  const rows = data?.rows ?? [];
  const tr = useMemo(() => (pick ? data?.trends.find((x) => x.club === pick) ?? null : null), [data, pick]);

  const fmt = (m: TrendMetric, n: number) =>
    m === 'smash' ? num(n, 2) : m === 'carry' ? num(lenNum(n), 0) : `${n > 0 ? '+' : ''}${num(n, 1)}\u00b0`;
  const head = (m: TrendMetric) => (m === 'carry' ? `${t('rg.m.carry')} (${unitLong})` : t(`rg.m.${m}`));

  return (
    <>
      <Card>
        <H2>{t('train.numbersTitle')}</H2>
        {rows.length === 0 ? (
          <Body muted>{t('train.numbersNone')}</Body>
        ) : (
          <>
            <Body muted style={{ fontSize: 12 }}>{t('train.numbersIntro')}</Body>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body muted style={{ flex: 1, fontSize: 12 }}>{t('train.h.club')}</Body>
              <Body muted style={{ flex: 1.2, fontSize: 12, textAlign: 'right' }}>{`${t('rg.m.carry')} (${unitLong})`}</Body>
              <Body muted style={{ flex: 1, fontSize: 12, textAlign: 'right' }}>{t('train.h.spread')}</Body>
              <Body muted style={{ flex: 1, fontSize: 12, textAlign: 'right' }}>{t('rg.m.smash')}</Body>
              <Body muted style={{ flex: 1.3, fontSize: 12, textAlign: 'right' }}>{t('train.h.source')}</Body>
            </Row>
            {rows.map((r) => (
              <Pressable
                key={r.club}
                accessibilityRole="button"
                onPress={() => setPick(pick === r.club ? null : r.club)}
                style={{ minHeight: 44, justifyContent: 'center', borderTopWidth: 1, borderTopColor: c.line, backgroundColor: pick === r.club ? c.cardAlt : 'transparent' }}
              >
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ flex: 1, fontWeight: '800', color: c.text }}>{r.club}</Text>
                  <Text style={{ flex: 1.2, textAlign: 'right', color: c.text, fontWeight: '700' }}>{num(lenNum(r.carryM), 0)}</Text>
                  <Text style={{ flex: 1, textAlign: 'right', color: c.muted }}>{r.carrySd === null ? '\u2013' : `\u00b1${num(lenNum(r.carrySd), 1)}`}</Text>
                  <Text style={{ flex: 1, textAlign: 'right', color: c.muted }}>{r.smash === null ? '\u2013' : num(r.smash, 2)}</Text>
                  <Text style={{ flex: 1.3, textAlign: 'right', color: c.muted, fontSize: 12 }}>
                    {r.source === 'range' ? `${t('train.src.range')} ${r.n}` : r.source === 'few' ? `${t('train.src.few')} ${r.n}` : t('train.src.distances')}
                  </Text>
                </Row>
              </Pressable>
            ))}
            <Body muted style={{ fontSize: 12 }}>{t('train.tapClub')}</Body>
          </>
        )}
      </Card>

      {pick && (
        <Card>
          <H2>{t('train.trendTitle', { club: pick })}</H2>
          {(() => {
            const r = rows.find((x) => x.club === pick);
            return r && r.savedCarryM !== null && r.source === 'range' ? (
              <Body muted style={{ fontSize: 12 }}>{t('train.savedAlso', { carry: `${num(lenNum(r.savedCarryM), 0)} ${unitLong}`, date: date(r.savedAt as string) })}</Body>
            ) : null;
          })()}
          {!tr ? (
            <Body muted>{t('rg.trendNeed', { n: TREND_RULES.minShots })}</Body>
          ) : (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <Body muted style={{ flex: 2 }}> </Body>
                {TREND_METRICS.map((m) => <Body key={m} muted style={{ flex: 1.2, fontSize: 12, textAlign: 'right' }}>{head(m)}</Body>)}
              </Row>
              {tr.weeks.map((w) => (
                <Row key={w.weekStart} style={{ justifyContent: 'space-between' }}>
                  <Body style={{ flex: 2, fontSize: 13 }}>{date(`${w.weekStart}T12:00:00`)} \u00b7 {t('rg.trendShots', { n: w.shots })}</Body>
                  {TREND_METRICS.map((m) => (
                    <Body key={m} style={{ flex: 1.2, textAlign: 'right' }}>
                      {w.values[m] === null ? '\u2013' : `${fmt(m, w.values[m] as number)}${w.n[m] < TREND_RULES.thinBelow ? '*' : ''}`}
                    </Body>
                  ))}
                </Row>
              ))}
              <Row style={{ justifyContent: 'space-between' }}>
                <Body style={{ flex: 2, fontWeight: '700', fontSize: 13 }}>{t('rg.trendChange')}</Body>
                {TREND_METRICS.map((m) => (
                  <Body key={m} style={{ flex: 1.2, textAlign: 'right', fontWeight: '700' }}>
                    {tr.change[m] === null ? '\u2013' : m === 'carry' ? `${(tr.change[m] as number) > 0 ? '+' : ''}${num(lenNum(tr.change[m] as number), 0)}` : fmt(m, tr.change[m] as number)}
                  </Body>
                ))}
              </Row>
              <Body muted style={{ fontSize: 12 }}>{t('rg.trendThin', { n: TREND_RULES.thinBelow })}</Body>
              <Body muted style={{ fontSize: 12 }}>{t('rg.trendNote')}</Body>
            </>
          )}
        </Card>
      )}

      <H2>{t('train.savedTitle')}</H2>
      <ClubDistances />
    </>
  );
}

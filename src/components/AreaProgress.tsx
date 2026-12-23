import React from 'react';
import { Pressable, Text } from 'react-native';
import { Body, Card, H2, Row } from './ui';
import { TrendBadge } from './TrendBadge';
import { listDrillLogs, shotsByRound } from '../db';
import { drillAreaTrend, HAS_ROUND_METRIC, roundTrend } from '../domain/drillProgress';
import { SHOT_TYPES, ShotType } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';

/** One row per shot type: drill results and round results side by side, each with its direction. */
export function AreaProgress({ onSelect }: { onSelect: (s: ShotType) => void }) {
  const { c } = useTheme();
  const { t, num } = useI18n();
  const { data } = useLoad(async () => ({ logs: await listDrillLogs(500), rounds: await shotsByRound(12) }));
  if (!data) return null;
  const sign = (d: number | null, digits = 0) => (d === null ? undefined : `${d > 0 ? '+' : ''}${digits ? num(d, digits) : Math.round(d)}`);
  return (
    <Card>
      <H2>{t('ap.title')}</H2>
      {SHOT_TYPES.map((s) => {
        const d = drillAreaTrend(data.logs, s);
        const r = HAS_ROUND_METRIC[s] ? roundTrend(s, data.rounds) : null;
        return (
          <Pressable key={s} accessibilityRole="button" onPress={() => onSelect(s)} style={{ minHeight: 44, paddingVertical: 6, gap: 2, borderTopWidth: 1, borderTopColor: c.line }}>
            <Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }}>{t(`dlib.shot.${s}`)}</Text>
            <Row style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Text style={{ color: c.muted, fontSize: 14 }}>{t('ap.drills')}:</Text>
              {d.pct === null ? <Text style={{ color: c.muted, fontSize: 14 }}>{t('ap.noDrills')}</Text> : (
                <>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{d.pct}%</Text>
                  <TrendBadge arrow={d.arrow} text={sign(d.delta)} />
                  <Text style={{ color: c.muted, fontSize: 13 }}>{t('dp.sessions', { n: d.sessions })}</Text>
                </>
              )}
            </Row>
            <Row style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <Text style={{ color: c.muted, fontSize: 14 }}>{t('ap.rounds')}:</Text>
              {r === null || r.value === null ? (
                <Text style={{ color: c.muted, fontSize: 14 }}>{r === null ? t('ap.noRoundData') : t('ap.noRounds')}</Text>
              ) : (
                <>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{s === 'putting' ? num(r.value, 2) : `${Math.round(r.value)}%`}</Text>
                  <Text style={{ color: c.muted, fontSize: 13 }}>{t(`ap.metric.${s}`)}</Text>
                  <TrendBadge arrow={r.arrow} text={sign(r.delta, s === 'putting' ? 2 : 0)} />
                </>
              )}
            </Row>
          </Pressable>
        );
      })}
      <Body muted style={{ fontSize: 12 }}>{t('ap.note')}</Body>
    </Card>
  );
}

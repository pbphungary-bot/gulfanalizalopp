import React from 'react';
import { Text, View } from 'react-native';
import { Body, Button, H2, Row } from './ui';
import { TrendBadge } from './TrendBadge';
import { getDrillTargets, listDrillLogs, setDrillTarget } from '../db';
import { BASICS_DRILL, drillTrend, levelOf, PROGRESS_RULES, raisedTarget, sessions, targetFor } from '../domain/drillProgress';
import { DRILL_BY_ID, drillText } from '../domain/drills';
import type { Drill } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';

/** Your own results on one drill: recent success rates, direction, target, and whether to level up or go back to basics. */
export function DrillProgress({ drill }: { drill: Drill }) {
  const { c } = useTheme();
  const { t, system } = useI18n();
  const { data, reload } = useLoad(async () => ({ logs: await listDrillLogs(500), targets: await getDrillTargets() }));
  if (!data) return null;
  const own = sessions(data.logs, (l) => l.drillId === drill.id);
  const trend = drillTrend(data.logs, drill.id);
  const saved = data.targets[drill.id];
  const target = targetFor(drill.shot, saved);
  const level = levelOf(own, target, trend);
  const R = PROGRESS_RULES;
  const change = async (v: number) => { await setDrillTarget(drill.id, Math.max(R.targetMin, Math.min(R.targetMax, v))); reload(); };
  const basicsId = BASICS_DRILL[drill.shot];
  const basicsName = DRILL_BY_ID[basicsId] ? drillText(DRILL_BY_ID[basicsId], t, system).name : '';

  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10 }}>
      <H2>{t('dp.title')}</H2>
      {own.length === 0 ? (
        <Body muted>{t('dp.none')}</Body>
      ) : (
        <>
          <Row style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{trend.pct}%</Text>
            <TrendBadge arrow={trend.arrow} text={trend.delta === null ? undefined : `${trend.delta > 0 ? '+' : ''}${trend.delta}`} />
          </Row>
          <Body muted>{trend.series.map((p) => `${p}%`).join(' → ')}</Body>
          <Body muted style={{ fontSize: 13 }}>
            {trend.arrow ? t(`dp.dir.${trend.arrow}`) : t('dp.few', { n: R.minAttempts })} · {t('dp.sessions', { n: own.length })}
          </Body>
        </>
      )}
      <Row style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{t('dp.target', { pct: target })}</Text>
        <Text style={{ color: c.muted, fontSize: 13 }}>{saved === undefined ? t('dp.suggested') : t('dp.yours')}</Text>
      </Row>
      <Row style={{ gap: 8 }}>
        <Button label="−" variant="secondary" compact onPress={() => change(target - R.targetStep)} />
        <Button label="+" variant="secondary" compact onPress={() => change(target + R.targetStep)} />
      </Row>
      {level === 'levelUp' && (
        <>
          <Text style={{ color: c.good, fontSize: 15, fontWeight: '700' }}>{t('dp.levelUp', { pct: raisedTarget(target) })}</Text>
          {raisedTarget(target) > target && <Button label={t('dp.raise', { pct: raisedTarget(target) })} variant="secondary" onPress={() => change(raisedTarget(target))} />}
        </>
      )}
      {level === 'basics' && (
        <Text style={{ color: c.bad, fontSize: 15, fontWeight: '700' }}>
          {basicsId === drill.id ? t('dp.basicsSame') : t('dp.basics', { name: basicsName })}
        </Text>
      )}
      <Body muted style={{ fontSize: 12 }}>{t('dp.note')}</Body>
    </View>
  );
}

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, H2, Row } from '../components/ui';
import { getPlan, listDrillLogs, savePlan, shotsByRound } from '../db';
import { buildWeeklyPlan, diagnose, sessionTitle } from '../domain/coach';
import { loadSignals } from '../db/signals';
import type { Profile } from '../domain/types';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';
import { Collapsible } from '../components/Collapsible';
import { ProgressSection } from './ProgressSection';
import { drillEffects } from '../domain/progress';

/** The weekly plan, signals and sessions. Shown inside the Training tab (no screen of its own). */
export function Coach({ profile }: { profile: Profile }) {
  const { c } = useTheme();
  const { t, tm, system } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { data, reload } = useLoad(getPlan);
  const [roundDays, setRoundDays] = useState<number[]>([5]);
  /** Tap a day to add or remove it; at least one day always stays selected. */
  const toggleDay = (i: number) => setRoundDays((cur) => (cur.includes(i) ? (cur.length > 1 ? cur.filter((d) => d !== i) : cur) : [...cur, i].sort((a, b) => a - b)));
  const { data: signals } = useLoad(() => loadSignals(profile), [profile]);
  const { data: effects } = useLoad(async () => {
    const [rounds, logs] = await Promise.all([shotsByRound(20), listDrillLogs(500)]);
    return drillEffects(rounds, logs);
  });

  const regenerate = async () => {
    const [rounds, logs] = await Promise.all([shotsByRound(10), listDrillLogs()]);
    const diag = diagnose(rounds.map((r) => r.shots), system);
    const signals = await loadSignals(profile);
    const plan = buildWeeklyPlan(profile, diag, logs, { roundDays, seed: Math.floor(Date.now() / 6.048e8), signals });
    await savePlan(plan);
    reload();
  };

  return (
    <>
      <Card>
        <H2>{t('coach.playDay')}</H2>
        <ChipRow>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <Chip key={i} label={t(`dayName.${i}`)} selected={roundDays.includes(i)} onPress={() => toggleDay(i)} />
          ))}
        </ChipRow>
        <Button label={data ? t('coach.rebuild') : t('coach.build')} onPress={regenerate} />
      </Card>

      <Card>
        <H2>{t('coach.signals')}</H2>
        {signals && signals.length > 0 ? (
          signals.map((s, i) => <Body key={i}>• {tm(s.reason)}</Body>)
        ) : (
          <Body muted>{t('coach.noSignals')}</Body>
        )}
        <Body muted style={{ fontSize: 12 }}>{t('coach.signalsNote')}</Body>
      </Card>

      {data && (
        <>
          <Card>
            <H2>{t('coach.why')}</H2>
            {data.rationale.map((r, i) => (
              <Body key={i}>• {tm(r)}</Body>
            ))}
            <Body muted>{t('coach.focus', { cat: t(`sg.${data.focus}`) })}</Body>
          </Card>
          {data.sessions.map((s, i) => (
            <Pressable key={i} onPress={() => (s.kind === 'round' ? nav.navigate('WarmUp') : nav.navigate('Session', { dayIndex: s.day }))} accessibilityRole="button">
              <Card>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '800', color: c.accent, width: 48 }}>{t(`dayName.${s.day}`)}</Text>
                  <Text style={{ flex: 1, fontSize: 16, color: c.text }}>{sessionTitle(s, t)}</Text>
                  <Text style={{ color: c.muted }}>{t('common.min', { n: s.minutes })}</Text>
                </Row>
              </Card>
            </Pressable>
          ))}
          {data.sessions.some((s) => s.kind === 'round') && <Body muted style={{ fontSize: 12 }}>{t('coach.warmupHint')}</Body>}
        </>
      )}
      <Collapsible
        title={t('prog.title')}
        summary={effects?.some((e) => e.enough) ? t('mg.sum.progress', { n: effects.filter((e) => e.enough).length }) : t('mg.noData')}
      >
        <ProgressSection effects={effects ?? []} />
      </Collapsible>
    </>
  );
}

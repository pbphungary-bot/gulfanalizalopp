import React, { useState } from 'react';
import { Body, Card, Chip, ChipRow, H1, H2, Row, Screen, SgValue } from '../components/ui';
import { getProfile, listDrillLogs, shotsByRound } from '../db';
import { diagnose, mastery } from '../domain/coach';
import { summarizeTiger5 } from '../domain/tiger5';
import type { SgCategory } from '../domain/types';
import { useI18n } from '../i18n';
import { useLoad } from '../useLoad';
import { ClubDistances } from './ClubDistances';
import { summarizeGir, summarizeGreens, summarizeTee } from '../domain/greens';
import { PuttingSection } from './PuttingSection';
import { drillEffects } from '../domain/progress';
import { ProgressSection } from './ProgressSection';
import { RangeList } from './RangeList';
import { TrendsSection } from './TrendsSection';
import { Tiger5Section } from './Tiger5Section';

const CATS: SgCategory[] = ['tee', 'approach', 'short', 'putting'];

export function MyGame() {
  const { t, tm, system } = useI18n();
  const [view, setView] = useState<'overview' | 'trends' | 'range' | 'clubs'>('overview');
  const { data } = useLoad(async () => {
    const [rounds, logs, profile] = await Promise.all([shotsByRound(20), listDrillLogs(500), getProfile()]);
    const recent = rounds.slice(0, 10);
    return {
      all: rounds,
      effects: drillEffects(rounds, logs),
      diag: diagnose(recent.map((r) => r.shots), system),
      logs,
      count: recent.length,
      tiger5: summarizeTiger5(recent),
      greens: summarizeGreens(recent.flatMap((r) => r.shots)),
      gir: summarizeGir(recent.flatMap((r) => r.shots)),
      tee: summarizeTee(recent.flatMap((r) => r.shots)),
      handicap: profile?.handicap ?? null,
    };
  });

  return (
    <Screen>
      <H1>{t('mg.title')}</H1>
      <ChipRow>
        <Chip label={t('mg.overview')} selected={view === 'overview'} onPress={() => setView('overview')} />
        <Chip label={t('mg.trends')} selected={view === 'trends'} onPress={() => setView('trends')} />
        <Chip label={t('mg.range')} selected={view === 'range'} onPress={() => setView('range')} />
        <Chip label={t('mg.clubs')} selected={view === 'clubs'} onPress={() => setView('clubs')} />
      </ChipRow>

      {view === 'clubs' && <ClubDistances />}
      {view === 'range' && <RangeList />}

      {view === 'trends' && data && <TrendsSection rounds={data.all} />}

      {view === 'overview' && data && (
        <>
          {data.diag.roundsAnalyzed > 0 && (
            <Card>
              <H2>{t('mg.working')}</H2>
              {CATS.filter((c) => data.diag.avgPerRound[c] > 0.05)
                .sort((a, b) => data.diag.avgPerRound[b] - data.diag.avgPerRound[a])
                .map((c) => (
                  <Row key={c} style={{ justifyContent: 'space-between' }}>
                    <Body>{t(`sg.${c}`)}</Body>
                    <SgValue value={data.diag.avgPerRound[c]} />
                  </Row>
                ))}
              {CATS.every((c) => data.diag.avgPerRound[c] <= 0.05) && <Body muted>{t('mg.nothingGaining')}</Body>}
              <Body muted style={{ fontSize: 12 }}>{t('mg.keep')}</Body>

              <H2>{t('mg.costing')}</H2>
              {CATS.filter((c) => data.diag.avgPerRound[c] < -0.05)
                .sort((a, b) => data.diag.avgPerRound[a] - data.diag.avgPerRound[b])
                .map((c) => (
                  <Row key={c} style={{ justifyContent: 'space-between' }}>
                    <Body>{t(`sg.${c}`)}</Body>
                    <SgValue value={data.diag.avgPerRound[c]} />
                  </Row>
                ))}
              {CATS.every((c) => data.diag.avgPerRound[c] >= -0.05) && <Body muted>{t('mg.nothingCosting')}</Body>}
              {data.diag.messages
                .filter((m) => m.k === 'diag.weakBand')
                .map((m, i) => (
                  <Body key={i} muted style={{ fontSize: 12 }}>{tm(m)}</Body>
                ))}
              {!data.diag.hasEnoughData && <Body muted style={{ fontSize: 12 }}>{t('mg.littleData')}</Body>}
              <Tiger5Section summary={data.tiger5} handicap={data.handicap} />
            </Card>
          )}
          <Card>
            <H2>{t('mg.sgPer', { n: data.diag.roundsAnalyzed || 0 })}</H2>
            {data.diag.roundsAnalyzed === 0 && <Body muted>{t('mg.playToSee')}</Body>}
            {data.diag.roundsAnalyzed > 0 &&
              CATS.map((c) => (
                <Row key={c} style={{ justifyContent: 'space-between' }}>
                  <Body>{t(`sg.${c}`)}</Body>
                  <SgValue value={data.diag.avgPerRound[c]} />
                </Row>
              ))}
            {!data.diag.hasEnoughData && data.diag.roundsAnalyzed > 0 && <Body muted>{t('mg.littleData')}</Body>}
          </Card>
          <Card>
            <H2>{t('mg.drillSuccess')}</H2>
            {CATS.map((c) => {
              const m = mastery(data.logs, c);
              return (
                <Row key={c} style={{ justifyContent: 'space-between' }}>
                  <Body>{t(`sg.${c}`)}</Body>
                  <Body muted>{m === null ? t('mg.notEnough') : `${Math.round(m * 100)}%`}</Body>
                </Row>
              );
            })}
          </Card>
          <ProgressSection effects={data.effects} />
          <PuttingSection greens={data.greens} tee={data.tee} gir={data.gir} />
        </>
      )}
    </Screen>
  );
}

import React, { useState } from 'react';
import { Body, Chip, ChipRow, H1, Row, Screen, SgValue } from '../components/ui';
import { getProfile, listDrillLogs, shotsByRound } from '../db';
import { diagnose, mastery } from '../domain/coach';
import { summarizeTiger5 } from '../domain/tiger5';
import type { SgCategory } from '../domain/types';
import { useI18n } from '../i18n';
import { useLoad } from '../useLoad';
import { summarizeGir, summarizeGreens, summarizeTee } from '../domain/greens';
import { ApproachSection, AroundGreenSection, PuttingSection, TeeSection } from './PuttingSection';
import { greenSectionsWithData } from '../domain/greens';
import { Collapsible } from '../components/Collapsible';
import { drillEffects } from '../domain/progress';
import { ProgressSection } from './ProgressSection';
import { TrendsSection } from './TrendsSection';
import { Tiger5Section } from './Tiger5Section';

const CATS: SgCategory[] = ['tee', 'approach', 'short', 'putting'];

export function MyGame() {
  const { t, tm, system } = useI18n();
  const [view, setView] = useState<'overview' | 'trends'>('overview');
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
      </ChipRow>

      {view === 'trends' && data && <TrendsSection rounds={data.all} />}

      {view === 'overview' && data && (() => {
        const has = greenSectionsWithData(data.greens, data.tee, data.gir);
        const pct = (a: number, b: number) => Math.round((a / b) * 100);
        const sum = {
          sg: data.diag.roundsAnalyzed > 0 ? t('mg.sum.rounds', { n: data.diag.roundsAnalyzed }) : t('mg.noData'),
          t5: data.tiger5 ? t('mg.sum.t5', { n: { n: data.tiger5.avgPer18.total, d: 1 } }) : t('mg.noData'),
          tee: has.tee ? t('mg.sum.fairways', { a: data.tee.fairways, b: data.tee.attempts, p: pct(data.tee.fairways, data.tee.attempts) }) : t('mg.noData'),
          app: has.approach ? t('mg.sum.gir', { a: data.gir.hit, b: data.gir.holes, p: pct(data.gir.hit, data.gir.holes) }) : t('mg.noData'),
          around: has.around ? t('mg.sum.chips', { n: data.greens.chips }) : t('mg.noData'),
          putt: has.putting && data.greens.puttsPerHole !== null ? t('mg.sum.putts', { n: { n: data.greens.puttsPerHole, d: 2 } }) : has.putting ? undefined : t('mg.noData'),
          prog: data.effects.some((e) => e.enough) ? t('mg.sum.progress', { n: data.effects.filter((e) => e.enough).length }) : t('mg.noData'),
        };
        return (
          <>
            <Collapsible title={t('mg.sgPer', { n: data.diag.roundsAnalyzed || 0 })} summary={sum.sg}>
              {data.diag.roundsAnalyzed === 0 && <Body muted>{t('mg.playToSee')}</Body>}
              {data.diag.roundsAnalyzed > 0 && (
                <>
                  {CATS.map((c) => (
                    <Row key={c} style={{ justifyContent: 'space-between' }}>
                      <Body>{t(`sg.${c}`)}</Body>
                      <SgValue value={data.diag.avgPerRound[c]} />
                    </Row>
                  ))}
                  {data.diag.messages
                    .filter((m) => m.k === 'diag.weakBand')
                    .map((m, i) => (
                      <Body key={i} muted style={{ fontSize: 12 }}>{tm(m)}</Body>
                    ))}
                  {!data.diag.hasEnoughData && <Body muted style={{ fontSize: 12 }}>{t('mg.littleData')}</Body>}
                </>
              )}
            </Collapsible>
            <Collapsible title={t('t5.title')} summary={sum.t5}>
              <Tiger5Section summary={data.tiger5} handicap={data.handicap} />
            </Collapsible>
            <Collapsible title={t('mg.sec.tee')} summary={sum.tee}><TeeSection tee={data.tee} /></Collapsible>
            <Collapsible title={t('mg.sec.approach')} summary={sum.app}><ApproachSection gir={data.gir} /></Collapsible>
            <Collapsible title={t('mg.sec.around')} summary={sum.around}><AroundGreenSection greens={data.greens} /></Collapsible>
            <Collapsible title={t('mg.sec.putting')} summary={sum.putt}><PuttingSection greens={data.greens} /></Collapsible>
            <Collapsible title={t('mg.drillSuccess')}>
              {CATS.map((c) => {
                const m = mastery(data.logs, c);
                return (
                  <Row key={c} style={{ justifyContent: 'space-between' }}>
                    <Body>{t(`sg.${c}`)}</Body>
                    <Body muted>{m === null ? t('mg.notEnough') : `${Math.round(m * 100)}%`}</Body>
                  </Row>
                );
              })}
            </Collapsible>
            <Collapsible title={t('prog.title')} summary={sum.prog}><ProgressSection effects={data.effects} /></Collapsible>
          </>
        );
      })()}
    </Screen>
  );
}

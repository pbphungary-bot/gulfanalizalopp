import React from 'react';
import { Body } from '../components/ui';
import { DrillEffect, MIN_ROUNDS_EACH_SIDE } from '../domain/progress';
import { useI18n } from '../i18n';

/** Shows whether results moved in the areas the player has drilled. Never claims cause. */
export function ProgressSection({ effects }: { effects: DrillEffect[] }) {
  const { t, num } = useI18n();
  if (!effects.length) return <Body muted>{t('mg.noData')}</Body>;
  const show = (e: DrillEffect, v: number | null) => (v === null ? '–' : e.category === 'putting' ? num(v, 2) : `${Math.round(v * 100)}%`);
  return (
    <>
      {effects.map((e) =>
        e.enough ? (
          <Body key={e.category}>
            {t('prog.line', {
              cat: t(`sg.${e.category}`), metric: t(`prog.metric.${e.category}`), before: show(e, e.before), after: show(e, e.after),
              nb: e.roundsBefore, na: e.roundsAfter,
            })}
          </Body>
        ) : (
          <Body key={e.category} muted>{t('prog.wait', { cat: t(`sg.${e.category}`), n: MIN_ROUNDS_EACH_SIDE })}</Body>
        ),
      )}
      <Body muted style={{ fontSize: 12 }}>{t('prog.note')}</Body>
    </>
  );
}

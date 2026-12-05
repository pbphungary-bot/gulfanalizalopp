import React from 'react';
import { Body, H2, Row } from '../components/ui';
import { useTheme } from '../theme';
import { beatTarget, TIGER5_CATEGORIES, typicalCategory, typicalFails, type Tiger5Summary } from '../domain/tiger5';
import { useI18n } from '../i18n';

/** Tiger 5 block inside "What's costing you strokes": your fails against the typical number for your handicap. */
export function Tiger5Section({ summary, handicap }: { summary: Tiger5Summary | null; handicap: number | null }) {
  const { t, num, date } = useI18n();
  const { c } = useTheme();

  if (!summary) {
    return (
      <>
        <H2>{t('t5.title')}</H2>
        <Body muted>{t('t5.none')}</Body>
      </>
    );
  }

  const avg = summary.avgPer18.total;
  const target = handicap === null ? null : beatTarget(handicap);
  const color = target === null ? c.text : avg <= target ? c.good : c.bad;

  return (
    <>
      <H2>{t('t5.title')}</H2>
      <Body muted style={{ fontSize: 12 }}>{t('t5.what')}</Body>
      <Row style={{ justifyContent: 'space-between' }}>
        <Body>{t('t5.yourAvg', { n: summary.rounds.length })}</Body>
        <Body style={{ fontWeight: '800', fontSize: 18, color }}>{num(avg, 1)}</Body>
      </Row>
      {handicap !== null && target !== null && (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('t5.typical', { h: { n: handicap, d: 1 } })}</Body>
            <Body muted>{num(typicalFails(handicap), 1)}</Body>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '800' }}>{t('t5.beat')}</Body>
            <Body style={{ fontWeight: '800' }}>{t('t5.orFewer', { v: { n: target, d: 1 } })}</Body>
          </Row>
        </>
      )}

      <Row style={{ justifyContent: 'space-between' }}>
        <Body muted style={{ fontSize: 12 }}>{t('t5.category')}</Body>
        <Body muted style={{ fontSize: 12 }}>{handicap !== null ? t('t5.youVsTypical') : t('t5.you')}</Body>
      </Row>
      {TIGER5_CATEGORIES.map((cat) => (
        <Row key={cat} style={{ justifyContent: 'space-between' }}>
          <Body>{t(`t5.cat.${cat}`)}</Body>
          <Body>
            {num(summary.avgPer18[cat], 1)}
            {handicap !== null && <Body muted> / {num(typicalCategory(cat, handicap), 1)}</Body>}
          </Body>
        </Row>
      ))}

      <Body muted style={{ fontSize: 12 }}>{t('t5.perRound')}</Body>
      {summary.rounds.map((r) => (
        <Row key={r.round.id} style={{ justifyContent: 'space-between' }}>
          <Body style={{ flexShrink: 1 }}>
            {date(r.round.playedAt)} · {r.round.course}
            {r.holes !== 18 ? ` ${t('t5.holes', { n: r.holes })}` : ''}
          </Body>
          <Body style={{ fontWeight: '800' }}>{num(r.counts.total)}</Body>
        </Row>
      ))}

      <Row style={{ justifyContent: 'space-between' }}>
        <Body>{t('t5.estHcp')}</Body>
        <Body style={{ fontWeight: '800' }}>{num(summary.estimatedHcp, 1)}</Body>
      </Row>
      <Body muted style={{ fontSize: 12 }}>
        {t(summary.method === 'weighted' ? 't5.methodWeighted' : 't5.methodSimple')} {t('t5.estimate')}
      </Body>
    </>
  );
}

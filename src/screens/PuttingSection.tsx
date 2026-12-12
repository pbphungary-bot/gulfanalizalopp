import React from 'react';
import { Body, Card, H2, Row } from '../components/ui';
import { GreenStats, hasGreenData, TeeStats } from '../domain/greens';
import { useI18n } from '../i18n';

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** Putting, short-game and tee-shot numbers from the shots the player recorded. */
export function PuttingSection({ greens, tee }: { greens: GreenStats; tee: TeeStats }) {
  const { t, num, short, len } = useI18n();

  if (!hasGreenData(greens, tee)) {
    return (
      <Card>
        <H2>{t('gr.title')}</H2>
        <Body muted>{t('gr.none')}</Body>
      </Card>
    );
  }

  const bandLabel = (lo: number, hi: number | null) => {
    if (lo === 0 && hi !== null) return `< ${short(hi)}`;
    return hi === null ? `${short(lo)}+` : `${short(lo)} – ${short(hi)}`;
  };
  const m = greens.misses;

  return (
    <Card>
      <H2>{t('gr.title')}</H2>

      {greens.holes > 0 && (
        <>
          <Body style={{ fontWeight: '800' }}>{t('gr.putting')} <Body muted>({t('gr.holesN', { n: greens.holes })})</Body></Body>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.puttsPerHole')}</Body>
            <Body style={{ fontWeight: '800' }}>{greens.puttsPerHole === null ? '–' : num(greens.puttsPerHole, 2)}</Body>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.onePutt')}</Body>
            <Body style={{ fontWeight: '800' }}>{greens.onePuttShare === null ? '–' : `${Math.round(greens.onePuttShare * 100)}%`}</Body>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.threePutt')}</Body>
            <Body style={{ fontWeight: '800' }}>{greens.threePuttHoles}</Body>
          </Row>
        </>
      )}
      {greens.firstPuttAvgM !== null && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Body>{t('gr.firstPutt')}</Body>
          <Body style={{ fontWeight: '800' }}>{short(greens.firstPuttAvgM)}</Body>
        </Row>
      )}

      {greens.bands.some((b) => b.putts > 0) && (
        <>
          <Body muted style={{ marginTop: 4 }}>{t('gr.makeByDist')}</Body>
          {greens.bands.filter((b) => b.putts > 0).map((b) => (
            <Row key={b.loM} style={{ justifyContent: 'space-between' }}>
              <Body>{bandLabel(b.loM, b.hiM)}</Body>
              <Body>{t('gr.ofN', { a: b.made, b: b.putts })} ({pct(b.made, b.putts)}%)</Body>
            </Row>
          ))}
        </>
      )}
      {m.total > 0 && (
        <>
          <Body muted style={{ marginTop: 4 }}>{t('gr.missed', { n: m.total })}</Body>
          <Body>
            {t('miss.short')} {pct(m.short, m.total)}% {'·'} {t('miss.long')} {pct(m.long, m.total)}% {'·'} {t('miss.left')} {pct(m.left, m.total)}% {'·'} {t('miss.right')} {pct(m.right, m.total)}%
          </Body>
        </>
      )}

      {(greens.chips > 0 || greens.putterFromOffGreen > 0) && (
        <>
          <Body style={{ fontWeight: '800', marginTop: 8 }}>{t('gr.offGreen')}</Body>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.chips')}</Body>
            <Body style={{ fontWeight: '800' }}>{greens.chips}</Body>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.putterOff')}</Body>
            <Body style={{ fontWeight: '800' }}>{greens.putterFromOffGreen}</Body>
          </Row>
        </>
      )}

      {greens.byKind.length > 0 && (
        <>
          <Body muted style={{ marginTop: 4 }}>{t('gr.shortGame')}</Body>
          {greens.byKind.map((k) => (
            <Body key={k.kind}>
              <Body style={{ fontWeight: '800' }}>{t(`kind.${k.kind}`)}: </Body>
              {t('gr.kindLine', { n: k.shots, pct: pct(k.onGreen, k.shots), h: k.holed })}
              {k.avgProximityM !== null ? ` \u00b7 ${t('gr.avgClose', { d: short(k.avgProximityM) })}` : ''}
            </Body>
          ))}
          {greens.unmarkedShortGame > 0 && <Body muted style={{ fontSize: 12 }}>{t('gr.unmarked', { n: greens.unmarkedShortGame })}</Body>}
        </>
      )}

      {tee.attempts > 0 && (
        <>
          <Body style={{ fontWeight: '800', marginTop: 8 }}>{t('gr.tee')}</Body>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.fairways')}</Body>
            <Body style={{ fontWeight: '800' }}>{t('gr.ofN', { a: tee.fairways, b: tee.attempts })} ({pct(tee.fairways, tee.attempts)}%)</Body>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.teeMissLeft')}</Body>
            <Body style={{ fontWeight: '800' }}>{tee.missLeft}</Body>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.teeMissRight')}</Body>
            <Body style={{ fontWeight: '800' }}>{tee.missRight}</Body>
          </Row>
          {tee.avgOfflineM !== null && (
            <Row style={{ justifyContent: 'space-between' }}>
              <Body>{t('gr.avgOff', { n: tee.offlineCount })}</Body>
              <Body style={{ fontWeight: '800' }}>{len(tee.avgOfflineM)}</Body>
            </Row>
          )}
        </>
      )}
    </Card>
  );
}

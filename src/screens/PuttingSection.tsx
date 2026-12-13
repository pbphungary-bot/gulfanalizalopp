import React from 'react';
import { Body, Row } from '../components/ui';
import { GirStats, GreenStats, greenSectionsWithData, TeeStats } from '../domain/greens';
import { useI18n } from '../i18n';

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

const bandLabelOf = (short: (m: number) => string, lo: number, hi: number | null) => {
  if (lo === 0 && hi !== null) return `< ${short(hi)}`;
  return hi === null ? `${short(lo)}+` : `${short(lo)} \u2013 ${short(hi)}`;
};

function None() {
  const { t } = useI18n();
  return <Body muted>{t('gr.none')}</Body>;
}

/** Off the tee: fairways and misses. */
export function TeeSection({ tee }: { tee: TeeStats }) {
  const { t, len } = useI18n();
  if (tee.attempts === 0) return <None />;
  return (
    <>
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
          {tee.missShort + tee.missLong > 0 && (
            <Row style={{ justifyContent: 'space-between' }}>
              <Body>{t('gr.teeMissShortLong')}</Body>
              <Body style={{ fontWeight: '800' }}>{tee.missShort} / {tee.missLong}</Body>
            </Row>
          )}
          {tee.avgOfflineM !== null && (
            <Row style={{ justifyContent: 'space-between' }}>
              <Body>{t('gr.avgOff', { n: tee.offlineCount })}</Body>
              <Body style={{ fontWeight: '800' }}>{len(tee.avgOfflineM)}</Body>
            </Row>
          )}
        </>
      )}
    </>
  );
}

/** Approach: greens in regulation and where they were missed. */
export function ApproachSection({ gir }: { gir: GirStats }) {
  const { t } = useI18n();
  if (gir.holes === 0) return <None />;
  return (
    <>
      {gir.holes > 0 && (
        <>
          <Body style={{ fontWeight: '800' }}>{t('gr.approach')}</Body>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>{t('gr.gir')}</Body>
            <Body style={{ fontWeight: '800' }}>{t('gr.ofN', { a: gir.hit, b: gir.holes })} ({pct(gir.hit, gir.holes)}%)</Body>
          </Row>
          {gir.missed.total > 0 && (
            <Body muted>
              {t('gr.girMiss', { n: gir.missed.total })}: {t('miss.left')} {pct(gir.missed.left, gir.missed.total)}% {'·'} {t('miss.right')} {pct(gir.missed.right, gir.missed.total)}% {'·'} {t('miss.short')} {pct(gir.missed.short, gir.missed.total)}% {'·'} {t('miss.long')} {pct(gir.missed.long, gir.missed.total)}%
            </Body>
          )}
        </>
      )}

    </>
  );
}

/** Around the green: chips and short-game shot types. */
export function AroundGreenSection({ greens }: { greens: GreenStats }) {
  const { t, short } = useI18n();
  if (!greenSectionsWithData(greens, { attempts: 0 } as TeeStats, { holes: 0 } as GirStats).around) return <None />;
  return (
    <>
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

    </>
  );
}

/** Putting: putts per hole, make rate by distance, missed sides. */
export function PuttingSection({ greens }: { greens: GreenStats }) {
  const { t, num, short } = useI18n();
  const m = greens.misses;
  const bandLabel = (lo: number, hi: number | null) => bandLabelOf(short, lo, hi);
  if (!greenSectionsWithData(greens, { attempts: 0 } as TeeStats, { holes: 0 } as GirStats).putting) return <None />;
  return (
    <>
      {greens.holes > 0 && (
        <>
          <Body style={{ fontWeight: '800', marginTop: 8 }}>{t('gr.putting')} <Body muted>({t('gr.holesN', { n: greens.holes })})</Body></Body>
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

    </>
  );
}

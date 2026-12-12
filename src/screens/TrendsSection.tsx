import React, { useState } from 'react';
import { Body, Card, Chip, ChipRow, H2, Row, SgValue } from '../components/ui';
import { SG_BASELINE } from '../domain/strokesGained';
import { weaknessBoard, Window, WINDOWS } from '../domain/weakness';
import type { Shot } from '../domain/types';
import { useI18n } from '../i18n';

/** Ranks tee, approach, short game and putting over the last 5, 10 or 20 rounds, with the direction of travel. */
export function TrendsSection({ rounds }: { rounds: { shots: Shot[] }[] }) {
  const { t, num } = useI18n();
  const [win, setWin] = useState<Window>(10);
  const board = weaknessBoard(rounds, win);
  return (
    <Card>
      <H2>{t('tr.title')}</H2>
      <ChipRow>
        {WINDOWS.map((w) => (
          <Chip key={w} label={t('tr.last', { n: w })} selected={win === w} onPress={() => setWin(w)} />
        ))}
      </ChipRow>
      {board.rounds === 0 ? (
        <Body muted>{t('mg.playToSee')}</Body>
      ) : (
        <>
          <Body muted>{t('tr.used', { n: board.rounds })}</Body>
          {board.ranked.map((r, i) => (
            <Row key={r.cat} style={{ justifyContent: 'space-between' }}>
              <Body>{i + 1}. {t(`sg.${r.cat}`)}</Body>
              <Row>
                <Body muted style={{ fontSize: 13 }}>
                  {r.change === null ? t('tr.noTrend') : `${r.change > 0.05 ? '▲' : r.change < -0.05 ? '▼' : '►'} ${r.change > 0 ? '+' : ''}${num(r.change, 1)}`}
                </Body>
                <SgValue value={r.avg} />
              </Row>
            </Row>
          ))}
          <Body muted style={{ fontSize: 12 }}>{t('tr.note')}</Body>
          {SG_BASELINE.validated ? null : <Body muted style={{ fontSize: 12 }}>{t('tr.placeholder')}</Body>}
        </>
      )}
    </Card>
  );
}

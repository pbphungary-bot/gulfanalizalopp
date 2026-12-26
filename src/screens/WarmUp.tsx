import React, { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { InjuryNote } from '../components/InjuryNote';
import { Body, Card, Chip, ChipRow, H2, Row, Screen } from '../components/ui';
import { getProfile, getSetting, saveSetting, shotsByRound } from '../db';
import { diagnose } from '../domain/coach';
import { buildWarmup, PART_PLACE, WARMUP_LENGTHS, WARMUP_PARTS, type WarmupLength, type WarmupPart } from '../domain/warmup';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';

interface Saved { length: WarmupLength; skip: WarmupPart[] }
const PLACE_KEY = { any: 'warmup.at.any', range: 'onb.range', putting: 'onb.putting', short: 'onb.short' } as const;

/** A warm-up before a round: the player picks the length (15, 30 or 45 minutes) and which parts to keep. */
export function WarmUp() {
  const { c } = useTheme();
  const { t, tm, system } = useI18n();
  const { data: profile } = useLoad(getProfile);
  const { data: diag } = useLoad(async () => diagnose((await shotsByRound(10)).map((r) => r.shots), system));
  const { data: saved } = useLoad(() => getSetting<Saved>('warmup'));
  const [length, setLength] = useState<WarmupLength>(30);
  const [skip, setSkip] = useState<WarmupPart[]>([]);
  const restored = useRef(false);

  // the player's last choice comes back the next time
  useEffect(() => {
    if (!saved || restored.current) return;
    restored.current = true;
    if (WARMUP_LENGTHS.includes(saved.length)) setLength(saved.length);
    setSkip((saved.skip ?? []).filter((p) => WARMUP_PARTS.includes(p)));
  }, [saved]);

  const choose = (l: WarmupLength, s: WarmupPart[]) => {
    setLength(l);
    setSkip(s);
    saveSetting('warmup', { length: l, skip: s } satisfies Saved).catch(() => {});
  };
  const toggle = (p: WarmupPart) => {
    const next = skip.includes(p) ? skip.filter((x) => x !== p) : [...skip, p];
    if (next.length >= WARMUP_PARTS.length) return; // at least one part stays
    choose(length, next);
  };

  const plan = buildWarmup(length, { skip, profile: profile ?? null, diag: diag ?? null });
  return (
    <Screen>
      <Body muted>{t('warmup.intro')}</Body>
      <Card>
        <H2>{t('warmup.length')}</H2>
        <ChipRow>
          {WARMUP_LENGTHS.map((l) => (
            <Chip key={l} label={t('common.min', { n: l })} selected={length === l} onPress={() => choose(l, skip)} />
          ))}
        </ChipRow>
        <H2>{t('warmup.parts')}</H2>
        <ChipRow>
          {WARMUP_PARTS.map((p) => (
            <Chip key={p} label={t(`warmup.part.${p}.name`)} selected={!skip.includes(p)} onPress={() => toggle(p)} />
          ))}
        </ChipRow>
      </Card>
      {plan.steps.map((s) => (
        <Card key={s.part}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: c.text }}>{t(`warmup.part.${s.part}.name`)}</Text>
            <Text style={{ color: c.accent, fontWeight: '800' }}>{t('common.min', { n: s.minutes })}</Text>
          </Row>
          <Body>{t(`warmup.part.${s.part}.how`)}</Body>
          <Body muted style={{ fontSize: 12 }}>{t(PLACE_KEY[PART_PLACE[s.part]])}</Body>
          {plan.focus === s.part && plan.why && <Text style={{ color: c.accent, fontSize: 14 }}>{tm(plan.why)}</Text>}
        </Card>
      ))}
      <Body style={{ fontWeight: '800' }}>{t('warmup.total', { n: plan.steps.reduce((a, s) => a + s.minutes, 0) })}</Body>
      <InjuryNote />
      <Body muted style={{ fontSize: 12 }}>{t('warmup.note')}</Body>
    </Screen>
  );
}

import React from 'react';
import { Body, Button, Card, H2 } from './ui';
import { Drill, Msg, Profile } from '../domain/types';
import { drillText } from '../domain/drills';
import { GymExercise, gymWhy } from '../domain/gym';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { Alert, Linking, Text } from 'react-native';
import { muscleWikiLink } from '../domain/muscleWikiSlugs';
import { gymEn } from '../i18n/gym';
import { DrillDiagram } from './DrillDiagram';
import { FormCheck } from './FormCheck';
import { DrillProgress } from './DrillProgress';

function Labeled({ label, children }: { label: string; children: string }) {
  return <Body><Body style={{ fontWeight: '800' }}>{label}: </Body>{children}</Body>;
}

/** A drill as one card: goal, what it works on, setup, steps, dose, success, and why it was suggested. */
export function DrillDetail({ drill, why, children }: { drill: Drill; why?: Msg; children?: React.ReactNode }) {
  const { c } = useTheme();
  const { t, tm, system } = useI18n();
  const text = drillText(drill, t, system);
  return (
    <Card>
      <H2>{text.name}</H2>
      {why && <Body style={{ color: c.accent }}>{t('session.why', { why: tm(why) })}</Body>}
      <Body>{text.goal}</Body>
      <DrillDiagram drill={drill} label={text.setup} />
      {text.tags.length > 0 && <Labeled label={t('drill.cardTags')}>{text.tags.join(', ')}</Labeled>}
      <Labeled label={t('drill.cardSetup')}>{text.setup}</Labeled>
      {text.steps.map((st, k) => <Body key={k}>{k + 1}. {st}</Body>)}
      <Body muted>{text.dose}</Body>
      <Labeled label={t('drill.cardSuccess')}>{text.rule}</Labeled>
      <DrillProgress drill={drill} />
      {children}
    </Card>
  );
}

/** Gym exercise details: tags, setup, how, success, and why it is in the plan. */
export function GymDetail({ ex, profile, extra }: { ex: GymExercise; profile: Profile | null; extra?: Msg }) {
  const { c } = useTheme();
  const { t, tm } = useI18n();
  const has = (k: string) => t(k) !== k;
  const why = extra ?? (profile ? gymWhy(ex, profile) : null);
  const tags = `${t(`gym.equip.${ex.equip}`)} · ${t(`gym.level.${ex.level}`)}`;
  return (
    <>
      <Body muted style={{ fontSize: 13 }}>{tags}</Body>
      <FormCheck exId={ex.id} />
      <Labeled label={t('gym.cardTags')}>{ex.muscles.map((m) => t(`gym.muscle.${m}`)).join(', ')}</Labeled>
      {ex.faults.length > 0 && <Labeled label={t('gym.cardFaults')}>{ex.faults.map((f) => t(`fault.${f}`)).join(', ')}</Labeled>}
      {has(`gym.ex.${ex.id}.setup`) && <Labeled label={t('gym.cardSetup')}>{t(`gym.ex.${ex.id}.setup`)}</Labeled>}
      {has(`gym.ex.${ex.id}.how`) && <Labeled label={t('gym.cardHow')}>{t(`gym.ex.${ex.id}.how`)}</Labeled>}
      {has(`gym.ex.${ex.id}.success`) && <Labeled label={t('gym.cardSuccess')}>{t(`gym.ex.${ex.id}.success`)}</Labeled>}
      {ex.avoid.length > 0 && <Body muted style={{ fontSize: 13 }}>{t('gym.cardAvoid')}: {ex.avoid.map((a) => t(`body.${a}`)).join(', ')}</Body>}
      {why && <Text style={{ color: c.accent, fontSize: 14 }}>{t('gym.cardWhy')}: {tm(why)}</Text>}
      <Button
        label={t('gym.muscleWiki')}
        variant="secondary"
        onPress={() => Linking.openURL(muscleWikiLink(ex.id, gymEn[`gym.ex.${ex.id}`] ?? ex.id)).catch(() => Alert.alert(t('gym.muscleWikiFail')))}
      />
      <Body muted style={{ fontSize: 12 }}>{t('gym.muscleWikiNote')}</Body>
    </>
  );
}

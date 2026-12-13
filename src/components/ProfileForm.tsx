import React, { useState } from 'react';
import { Alert, Switch, Text } from 'react-native';
import { Body, Button, Card, Chip, ChipRow, Field, H2, Row } from './ui';
import { useI18n } from '../i18n';
import { BODY_AREAS, BodyArea, FAULTS, Fault, GYM_WISHES, GymWish, Handedness, Profile, SgCategory } from '../domain/types';

const CATS: SgCategory[] = ['tee', 'approach', 'short', 'putting'];
const EQUIP: NonNullable<Profile['equipment']>[number][] = ['band', 'dumbbell', 'gym'];
const LEVELS: (1 | 2 | 3)[] = [1, 2, 3];

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', minHeight: 48 }}>
      <Text style={{ fontSize: 16, flex: 1 }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </Row>
  );
}

const toggle = <T,>(list: T[] | undefined, v: T): T[] => {
  const cur = list ?? [];
  return cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
};

/** The one player profile: used by first-run setup and by the edit screen, so both ask the same things. */
export function ProfileForm({ initial, submitLabel, onSubmit }: { initial: Profile; submitLabel: string; onSubmit: (p: Profile) => void | Promise<void> }) {
  const { t, num } = useI18n();
  const [p, setP] = useState<Profile>(initial);
  const [hcp, setHcp] = useState(num(initial.handicap, 1).replace(',', '.'));
  const [target, setTarget] = useState(num(initial.targetHandicap, 1).replace(',', '.'));
  const [days, setDays] = useState(String(initial.practiceDaysPerWeek));
  const [mins, setMins] = useState(String(initial.practiceMinutesPerWeek));
  const [gymDays, setGymDays] = useState(String(initial.gymDaysPerWeek));

  const submit = async () => {
    const h = parseFloat(hcp.replace(',', '.'));
    const tg = parseFloat(target.replace(',', '.'));
    const d = parseInt(days, 10);
    const m = parseInt(mins, 10);
    const g = parseInt(gymDays, 10);
    if ([h, tg, d, m, g].some((n) => Number.isNaN(n)) || d < 1 || d > 6 || g < 0 || g > 5 || m < 30) {
      Alert.alert(t('onb.checkTitle'), t('onb.checkBody'));
      return;
    }
    await onSubmit({ ...p, handicap: h, targetHandicap: tg, practiceDaysPerWeek: d, practiceMinutesPerWeek: m, gymDaysPerWeek: g });
  };

  return (
    <>
      <Card>
        <H2>{t('onb.you')}</H2>
        <Field label={t('onb.name')} value={p.name} onChangeText={(name) => setP({ ...p, name })} />
        <Field label={t('onb.handicap')} value={hcp} onChangeText={setHcp} keyboardType="decimal-pad" />
        <Field label={t('onb.target')} value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        <Body muted>{t('prof.hand')}</Body>
        <ChipRow>
          {(['right', 'left'] as Handedness[]).map((h) => (
            <Chip key={h} label={t(`prof.hand.${h}`)} selected={p.handedness === h} onPress={() => setP({ ...p, handedness: p.handedness === h ? null : h })} />
          ))}
        </ChipRow>
      </Card>
      <Card>
        <H2>{t('prof.weak')}</H2>
        <Body muted>{t('prof.weakHint')}</Body>
        <ChipRow>
          {CATS.map((c) => (
            <Chip key={c} label={t(`sg.${c}`)} selected={!!p.weaknesses?.includes(c)} onPress={() => setP({ ...p, weaknesses: toggle(p.weaknesses, c) })} />
          ))}
        </ChipRow>
      </Card>
      <Card>
        <H2>{t('prof.faults')}</H2>
        <Body muted>{t('prof.faultsHint')}</Body>
        <ChipRow>
          {FAULTS.map((f: Fault) => (
            <Chip key={f} label={t(`fault.${f}`)} selected={!!p.faults?.includes(f)} onPress={() => setP({ ...p, faults: toggle(p.faults, f) })} />
          ))}
        </ChipRow>
      </Card>
      <Card>
        <H2>{t('onb.time')}</H2>
        <Field label={t('onb.practiceDays')} value={days} onChangeText={setDays} keyboardType="numeric" />
        <Field label={t('onb.practiceMinutes')} value={mins} onChangeText={setMins} keyboardType="numeric" />
        <Field label={t('onb.gymDays')} value={gymDays} onChangeText={setGymDays} keyboardType="numeric" />
      </Card>
      <Card>
        <H2>{t('prof.gymWish')}</H2>
        <Body muted>{t('prof.gymWishHint')}</Body>
        <ChipRow>
          {GYM_WISHES.map((w: GymWish) => (
            <Chip key={w} label={t(`prof.wish.${w}`)} selected={!!p.gymWishes?.includes(w)} onPress={() => setP({ ...p, gymWishes: toggle(p.gymWishes, w) })} />
          ))}
        </ChipRow>
        <H2>{t('prof.equip')}</H2>
        <Body muted>{t('prof.equipHint')}</Body>
        <ChipRow>
          {EQUIP.map((e) => (
            <Chip key={e} label={t(`prof.equip.${e}`)} selected={!!p.equipment?.includes(e)} onPress={() => setP({ ...p, equipment: toggle(p.equipment, e) })} />
          ))}
        </ChipRow>
        <H2>{t('prof.level')}</H2>
        <Body muted>{t('prof.levelHint')}</Body>
        <ChipRow>
          {LEVELS.map((l) => (
            <Chip key={l} label={t(`gym.level.${l}`)} selected={p.gymLevel === l} onPress={() => setP({ ...p, gymLevel: p.gymLevel === l ? null : l })} />
          ))}
        </ChipRow>
        <H2>{t('prof.injuries')}</H2>
        <Body muted>{t('prof.injuriesHint')}</Body>
        <ChipRow>
          {BODY_AREAS.map((b: BodyArea) => (
            <Chip key={b} label={t(`body.${b}`)} selected={!!p.injuries?.includes(b)} onPress={() => setP({ ...p, injuries: toggle(p.injuries, b) })} />
          ))}
        </ChipRow>
      </Card>
      <Card>
        <H2>{t('onb.access')}</H2>
        <Toggle label={t('onb.range')} value={p.hasRange} onChange={(hasRange) => setP({ ...p, hasRange })} />
        <Toggle label={t('onb.putting')} value={p.hasPuttingGreen} onChange={(hasPuttingGreen) => setP({ ...p, hasPuttingGreen })} />
        <Toggle label={t('onb.short')} value={p.hasShortGameArea} onChange={(hasShortGameArea) => setP({ ...p, hasShortGameArea })} />
        <Toggle label={t('onb.gym')} value={p.hasGym} onChange={(hasGym) => setP({ ...p, hasGym })} />
        <Toggle label={t('onb.monitor')} value={p.usesLaunchMonitor} onChange={(usesLaunchMonitor) => setP({ ...p, usesLaunchMonitor })} />
      </Card>
      <Button label={submitLabel} onPress={submit} />
    </>
  );
}

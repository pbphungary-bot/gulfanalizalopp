import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { GymDetail } from '../components/Cards';
import { Body, Card, Chip, ChipRow, H2, Row, Screen, Select } from '../components/ui';
import { getProfile } from '../db';
import { EQUIPMENT, Equipment, fitsProfile, GYM_LIBRARY, GYM_TEMPLATE_KEYS, GymTemplateKey, prescription } from '../domain/gym';
import { GYM_WISHES, GymWish } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { useLoad } from '../useLoad';

/** Every gym exercise with its tags, filterable by goal, workout type, equipment and the player's profile. */
export function GymLibrary() {
  const { c } = useTheme();
  const { t } = useI18n();
  const { data: profile } = useLoad(getProfile);
  const [goal, setGoal] = useState<GymWish | null>(null);
  const [cat, setCat] = useState<GymTemplateKey | null>(null);
  const [equip, setEquip] = useState<Equipment | null>(null);
  const [fits, setFits] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const shown = GYM_LIBRARY.filter(
    (e) =>
      (!goal || e.goals.includes(goal)) &&
      (!cat || e.cat === cat) &&
      (!equip || e.equip === equip) &&
      (!fits || fitsProfile(e, profile ?? null)),
  );
  const goalOptions = [{ key: '', label: t('lib.anyGoal') }, ...GYM_WISHES.map((w) => ({ key: w, label: t(`prof.wish.${w}`) }))];

  return (
    <Screen>
      <Body muted>{t('lib.intro')}</Body>
      <Select
        label={t('lib.goal')}
        placeholder={t('lib.anyGoal')}
        valueLabel={goal ? t(`prof.wish.${goal}`) : undefined}
        options={goalOptions}
        selectedKey={goal ?? ''}
        onSelect={(k) => setGoal(k ? (k as GymWish) : null)}
        searchable
        searchPlaceholder={t('lib.search')}
        emptyText={t('lib.noGoal')}
        closeLabel={t('lib.close')}
      />
      <ChipRow>
        <Chip label={t('lib.allTypes')} selected={!cat} onPress={() => setCat(null)} />
        {GYM_TEMPLATE_KEYS.map((k) => (
          <Chip key={k} label={t(`gym.tpl.${k}.title`)} selected={cat === k} onPress={() => setCat(cat === k ? null : k)} />
        ))}
      </ChipRow>
      <ChipRow>
        <Chip label={t('lib.anyEquip')} selected={!equip} onPress={() => setEquip(null)} />
        {EQUIPMENT.map((k) => (
          <Chip key={k} label={t(`gym.equip.${k}`)} selected={equip === k} onPress={() => setEquip(equip === k ? null : k)} />
        ))}
      </ChipRow>
      <ChipRow>
        <Chip label={t('lib.fits')} selected={fits} onPress={() => setFits(!fits)} />
      </ChipRow>
      <Body muted>{t('lib.count', { n: shown.length })}</Body>

      {shown.length === 0 && <Card><Body>{t('lib.empty')}</Body></Card>}
      {shown.map((e) => {
        const isOpen = open === e.id;
        return (
          <Card key={e.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityHint={isOpen ? t('lib.hide') : t('lib.show')}
              onPress={() => setOpen(isOpen ? null : e.id)}
              style={{ minHeight: 44, gap: 4 }}
            >
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <H2>{t(`gym.ex.${e.id}`)}</H2>
                <Text style={{ color: c.muted }}>{prescription(e, t)}</Text>
              </Row>
              <Text style={{ color: c.muted, fontSize: 13 }}>
                {t(`gym.tpl.${e.cat}.title`)} · {t(`gym.equip.${e.equip}`)} · {t(`gym.level.${e.level}`)}
              </Text>
              <Text style={{ color: c.accent, fontSize: 14 }}>{isOpen ? t('lib.hide') : t('lib.show')}</Text>
            </Pressable>
            {isOpen && <GymDetail ex={e} profile={profile ?? null} />}
          </Card>
        );
      })}
      <Body muted style={{ fontSize: 12 }}>{t('gym.safety')}</Body>
    </Screen>
  );
}

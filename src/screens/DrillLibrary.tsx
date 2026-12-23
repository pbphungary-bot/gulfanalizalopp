import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { AreaProgress } from '../components/AreaProgress';
import { DrillDetail } from '../components/Cards';
import { Body, Button, Card, Chip, ChipRow, H2, Screen } from '../components/ui';
import { DRILLS, drillText } from '../domain/drills';
import { SHOT_TYPES, ShotType } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';

/** Every practice drill, grouped by shot type. Tap a drill for its card; log a result from there. */
export function DrillLibrary() {
  const { c } = useTheme();
  const { t, system } = useI18n();
  const nav = useNavigation<any>();
  const [shot, setShot] = useState<ShotType | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const types = shot ? [shot] : [...SHOT_TYPES];
  return (
    <Screen>
      <Body muted>{t('dlib.intro')}</Body>
      <AreaProgress onSelect={(s) => setShot(s)} />
      <ChipRow>
        <Chip label={`${t('dlib.all')} (${DRILLS.length})`} selected={!shot} onPress={() => setShot(null)} />
        {SHOT_TYPES.map((s) => (
          <Chip
            key={s}
            label={`${t(`dlib.shot.${s}`)} (${DRILLS.filter((d) => d.shot === s).length})`}
            selected={shot === s}
            onPress={() => setShot(shot === s ? null : s)}
          />
        ))}
      </ChipRow>
      {types.map((s) => {
        const list = DRILLS.filter((d) => d.shot === s);
        return (
          <React.Fragment key={s}>
            <H2>{t(`dlib.shot.${s}`)} · {t('dlib.count', { n: list.length })}</H2>
            {list.map((d) => {
              const isOpen = open === d.id;
              const text = drillText(d, t, system);
              return (
                <Card key={d.id}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    onPress={() => setOpen(isOpen ? null : d.id)}
                    style={{ minHeight: 44, gap: 4 }}
                  >
                    <Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }}>{text.name}</Text>
                    <Text style={{ color: c.muted, fontSize: 13 }}>{text.dose}</Text>
                    <Text style={{ color: c.accent, fontSize: 14 }}>{isOpen ? t('lib.hide') : t('lib.show')}</Text>
                  </Pressable>
                  {isOpen && (
                    <DrillDetail drill={d}>
                      <Button label={t('session.logResults')} variant="secondary" onPress={() => nav.navigate('Drill', { drillId: d.id })} />
                    </DrillDetail>
                  )}
                </Card>
              );
            })}
          </React.Fragment>
        );
      })}
    </Screen>
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Button, Chip, ChipRow, H1, Screen } from '../components/ui';
import type { Profile } from '../domain/types';
import { useI18n } from '../i18n';
import { ClubsOverview } from './ClubsOverview';
import { Coach } from './Coach';
import { Fitness } from './Fitness';
import { RangeList } from './RangeList';

type View3 = 'week' | 'range' | 'gym';
type RangeView = 'sessions' | 'clubs';

/**
 * Practice and conditioning in one place: this week's plan, the range (sessions and club numbers) and the gym.
 * The plan already schedules gym sessions, so they live next to each other.
 */
export function Training({ profile }: { profile: Profile }) {
  const { t } = useI18n();
  const nav = useNavigation<any>();
  const [view, setView] = useState<View3>('week');
  const [rangeView, setRangeView] = useState<RangeView>('sessions');
  return (
    <Screen>
      <H1>{t('train.title')}</H1>
      <ChipRow>
        <Chip label={t('train.week')} selected={view === 'week'} onPress={() => setView('week')} />
        <Chip label={t('train.range')} selected={view === 'range'} onPress={() => setView('range')} />
        <Chip label={t('train.gym')} selected={view === 'gym'} onPress={() => setView('gym')} />
      </ChipRow>

      {view === 'week' && <Coach profile={profile} />}
      {view === 'week' && <Button label={t('dlib.open')} variant="secondary" onPress={() => nav.navigate('DrillLibrary')} />}

      {view === 'range' && (
        <>
          <ChipRow>
            <Chip label={t('train.sessions')} selected={rangeView === 'sessions'} onPress={() => setRangeView('sessions')} />
            <Chip label={t('train.clubs')} selected={rangeView === 'clubs'} onPress={() => setRangeView('clubs')} />
          </ChipRow>
          {rangeView === 'sessions' ? <RangeList /> : <ClubsOverview />}
        </>
      )}

      {/* The gym stays mounted while hidden, so a running rest timer and typed sets are not lost when switching views. */}
      <View style={{ display: view === 'gym' ? 'flex' : 'none', gap: 16 }}>
        <Fitness />
      </View>
    </Screen>
  );
}

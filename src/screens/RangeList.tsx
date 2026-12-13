import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable } from 'react-native';
import { Body, Button, Card, H2, Row } from '../components/ui';
import { createRangeSession, listRangeSessions } from '../db/range';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useLoad } from '../useLoad';

/** Training plan > Range > Sessions: every range session as a record, newest first. */
export function RangeList() {
  const { t, tn, date } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { data } = useLoad(listRangeSessions);
  const start = async () => {
    const id = await createRangeSession({ date: new Date().toISOString(), goal: '', notes: '' });
    nav.navigate('RangeSession', { sessionId: id });
  };
  return (
    <>
      <Button label={t('rg.new')} onPress={start} />
      {data && data.length === 0 && <Card><Body muted>{t('rg.none')}</Body></Card>}
      {data?.map((s) => (
        <Pressable key={s.id} accessibilityRole="button" onPress={() => nav.navigate('RangeSession', { sessionId: s.id })}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <H2>{date(s.date)}</H2>
              <Body muted>{tn('rg.shotsCount', s.shots)}</Body>
            </Row>
            {!!s.goal && <Body>{s.goal}</Body>}
            {s.clubs.length > 0 && <Body muted>{s.clubs.join(', ')}</Body>}
          </Card>
        </Pressable>
      ))}
    </>
  );
}

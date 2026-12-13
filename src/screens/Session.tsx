import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { InjuryNote } from '../components/InjuryNote';
import React from 'react';
import { Body, Button, Card, H1, H2, Screen } from '../components/ui';
import { getPlan } from '../db';
import { sessionTitle } from '../domain/coach';
import { DRILL_BY_ID } from '../domain/drills';
import { gymSession, prescription } from '../domain/gym';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { getProfile } from '../db';
import { DrillDetail, GymDetail } from '../components/Cards';
import { useLoad } from '../useLoad';

export function Session() {
  const { t, system } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const { params } = useRoute<RouteProp<RootStackParams, 'Session'>>();
  const { data: plan } = useLoad(getPlan);
  const { data: profile } = useLoad(getProfile);
  const sessions = plan?.sessions.filter((s) => s.day === params.dayIndex) ?? [];
  const mobility = gymSession('mobility', profile ?? null).map((x) => x.ex);

  return (
    <Screen>
      {sessions.map((s, i) => (
        <Card key={i}>
          <H1>{sessionTitle(s, t)}</H1>
          <Body muted>{t('common.minutes', { n: s.minutes })}</Body>
          {s.kind === 'practice' &&
            s.drillIds?.map((id) => {
              const d = DRILL_BY_ID[id];
              if (!d) return null;
              return (
                <DrillDetail key={id} drill={d} why={s.drillWhy?.[id]}>
                  <Button label={t('session.logResults')} variant="secondary" onPress={() => nav.navigate('Drill', { drillId: id })} />
                </DrillDetail>
              );
            })}
          {s.kind === 'gym' && s.gymTemplate && (
            <>
              <Body>{t(`gym.tpl.${s.gymTemplate}.note`)}</Body>
              {gymSession(s.gymTemplate, profile ?? null).map(({ ex: e, extra }) => (
                <Card key={e.id}>
                  <H2>{t(`gym.ex.${e.id}`)} · {prescription(e, t)}</H2>
                  <GymDetail ex={e} profile={profile ?? null} extra={extra} />
                </Card>
              ))}
              <Body muted>{t('gym.safety')}</Body>
              <InjuryNote />
            </>
          )}
          {s.kind === 'recovery' &&
            mobility.map((e) => (
              <Body key={e.id}>• {t(`gym.ex.${e.id}`)} — {prescription(e, t)}</Body>
            ))}
        </Card>
      ))}
    </Screen>
  );
}

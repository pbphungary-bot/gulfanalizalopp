import React from 'react';
import { Body, H1, Row, Screen } from '../components/ui';
import { LanguageToggle } from '../components/LanguageToggle';
import { ProfileForm } from '../components/ProfileForm';
import { UnitsToggle } from '../components/UnitsToggle';
import { saveProfile } from '../db';
import { useI18n } from '../i18n';
import { DEFAULT_PROFILE, Profile } from '../domain/types';

export function Onboarding({ onDone }: { onDone: (p: Profile) => void }) {
  const { t } = useI18n();
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <H1>{t('onb.title')}</H1>
        <UnitsToggle />
        <LanguageToggle />
      </Row>
      <Body muted>{t('onb.intro')}</Body>
      <ProfileForm
        initial={DEFAULT_PROFILE}
        submitLabel={t('onb.build')}
        onSubmit={async (profile) => {
          await saveProfile(profile);
          onDone(profile);
        }}
      />
    </Screen>
  );
}

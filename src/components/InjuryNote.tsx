import React from 'react';
import { Body } from './ui';
import { getProfile } from '../db';
import { useI18n } from '../i18n';
import { useLoad } from '../useLoad';

/** Reminder on gym screens when the player marked sore areas. A caution only, never advice on treatment. */
export function InjuryNote() {
  const { t } = useI18n();
  const { data } = useLoad(getProfile);
  const areas = data?.injuries ?? [];
  if (!areas.length) return null;
  return <Body muted style={{ fontSize: 12 }}>{t('gym.injuryNote', { areas: areas.map((a) => t(`body.${a}`)).join(', ') })}</Body>;
}

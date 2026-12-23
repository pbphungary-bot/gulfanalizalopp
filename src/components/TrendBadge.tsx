import React from 'react';
import { Text } from 'react-native';
import type { Arrow } from '../domain/drillProgress';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';

/** ▲ heading the right way, ▼ heading the wrong way, ▶ about the same. The colour is never the only signal. */
export function TrendBadge({ arrow, text }: { arrow: Arrow | null; text?: string }) {
  const { c } = useTheme();
  const { t } = useI18n();
  if (!arrow) return null;
  const glyph = arrow === 'up' ? '▲' : arrow === 'down' ? '▼' : '▶';
  const color = arrow === 'up' ? c.good : arrow === 'down' ? c.bad : c.muted;
  return (
    <Text accessibilityLabel={`${t(`trend.${arrow}`)}${text ? ` ${text}` : ''}`} style={{ color, fontWeight: '800', fontSize: 15 }}>
      {glyph}{text ? ` ${text}` : ''}
    </Text>
  );
}

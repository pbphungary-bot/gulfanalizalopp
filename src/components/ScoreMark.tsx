import React from 'react';
import { Text, View } from 'react-native';
import { ScoreKind, scoreKind } from '../domain/scoreKind';
import { useTheme } from '../theme';

/** Scorecard colours: eagle gold, birdie red, par plain, bogey blue, double bogey or worse deep blue. */
export const SCORE_COLORS: Record<ScoreKind, string | null> = {
  eagle: '#E0A800', birdie: '#E5484D', par: null, bogey: '#3E82F7', double: '#6C5CE7',
};

/**
 * A hole score drawn like a paper scorecard: a circle for birdie, a double circle for eagle, a square for bogey,
 * a double square for double bogey or worse. The shape means the same as the colour, so it does not rely on colour alone.
 */
export function ScoreMark({ strokes, par, size = 44, selected, empty }: { strokes: number | undefined; par: number | null | undefined; size?: number; selected?: boolean; empty?: boolean }) {
  const { c } = useTheme();
  const kind = strokes === undefined ? null : scoreKind(strokes, par);
  const col = (kind && SCORE_COLORS[kind]) || c.text;
  const round = kind === 'eagle' || kind === 'birdie' || kind === null || kind === 'par';
  const dbl = kind === 'eagle' || kind === 'double';
  const radius = round ? size / 2 : 6;
  const ring = selected ? c.accent : kind && SCORE_COLORS[kind] ? col : c.line;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size, height: size, borderRadius: radius, borderWidth: selected ? 3 : 2, borderColor: ring, alignItems: 'center', justifyContent: 'center', backgroundColor: strokes !== undefined ? c.cardAlt : 'transparent' }}>
        {dbl && <View style={{ position: 'absolute', width: size - 10, height: size - 10, borderRadius: round ? (size - 10) / 2 : 3, borderWidth: 1.5, borderColor: col }} />}
        <Text style={{ fontSize: size * 0.4, fontWeight: '800', color: strokes === undefined || empty ? c.muted : col }}>{strokes === undefined ? '\u00b7' : strokes}</Text>
      </View>
    </View>
  );
}

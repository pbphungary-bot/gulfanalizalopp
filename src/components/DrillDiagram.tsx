import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { DIAGRAMS, Shape } from '../domain/drillDiagrams';
import { drillNumbers } from '../domain/drills';
import type { Drill } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';

/** Top-view picture of how to lay out a drill, drawn with plain Views. Nothing is shown for drills without a layout. */
export function DrillDiagram({ drill, label }: { drill: Drill; label?: string }) {
  const { c } = useTheme();
  const { t, system } = useI18n();
  const [w, setW] = useState(0);
  const shapes = DIAGRAMS[drill.id];
  if (!shapes) return null;
  const h = w * 0.6;
  const nums = drillNumbers(drill, system);
  const px = (x: number) => (x / 100) * w;
  const py = (y: number) => (y / 100) * h;

  const labelOf = (s: Shape) => {
    if (!s.label) return null;
    const n = s.p ? nums[s.p] : undefined;
    return t(s.label, { n: n ?? '', u: s.unit === 's' ? nums.s : nums.u });
  };
  const segment = (s: Shape, thick: number, color: string, key: string) => {
    const x1 = px(s.x), y1 = py(s.y), x2 = px(s.x2 ?? s.x), y2 = py(s.y2 ?? s.y);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    return (
      <View
        key={key}
        style={{
          position: 'absolute', left: (x1 + x2) / 2 - len / 2, top: (y1 + y2) / 2 - thick / 2,
          width: len, height: thick, borderRadius: thick / 2, backgroundColor: color,
          transform: [{ rotate: `${ang}rad` }],
        }}
      />
    );
  };
  const tag = (s: Shape, i: number, dx = 8, dy = -6) => {
    const l = labelOf(s);
    if (!l) return null;
    return (
      <Text key={`l${i}`} style={{ position: 'absolute', left: px(s.x) + dx, top: py(s.y) + dy, color: c.muted, fontSize: 11, fontWeight: '700' }}>
        {l}
      </Text>
    );
  };

  return (
    <View accessible accessibilityLabel={label ?? t('diagram.title')}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>{t('diagram.title')}</Text>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ width: '100%', height: h || 150, borderRadius: 14, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}
      >
        {w > 0 && shapes.map((s, i) => {
          if (s.k === 'stick') return <React.Fragment key={i}>{segment(s, 4, c.accent, `s${i}`)}{tag(s, i, 6, 0)}</React.Fragment>;
          if (s.k === 'line') return <React.Fragment key={i}>{segment(s, 2, c.muted, `s${i}`)}{tag(s, i, 4, 4)}</React.Fragment>;
          if (s.k === 'arrow') {
            const dx = px((s.x2 ?? s.x) - s.x), dy = py((s.y2 ?? s.y) - s.y);
            const ang = Math.atan2(dy, dx);
            return (
              <React.Fragment key={i}>
                {segment({ ...s, k: 'line' }, 2, c.muted, `a${i}`)}
                <View style={{
                  position: 'absolute', left: px(s.x2 ?? s.x) - 5, top: py(s.y2 ?? s.y) - 5, width: 10, height: 10,
                  borderTopWidth: 2, borderRightWidth: 2, borderColor: c.muted, transform: [{ rotate: `${ang - Math.PI / 4}rad` }],
                }} />
              </React.Fragment>
            );
          }
          if (s.k === 'target') {
            const r = ((s.r ?? 6) / 100) * w;
            return (
              <React.Fragment key={i}>
                <View style={{ position: 'absolute', left: px(s.x) - r, top: py(s.y) - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 2, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: r * 0.6, height: r * 0.6, borderRadius: r * 0.3, backgroundColor: c.accent }} />
                </View>
                {tag(s, i, r + 6, -6)}
              </React.Fragment>
            );
          }
          if (s.k === 'hole') {
            return (
              <React.Fragment key={i}>
                <View style={{ position: 'absolute', left: px(s.x) - 7, top: py(s.y) - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: c.bg, borderWidth: 2, borderColor: c.text }} />
                {tag(s, i, 12, -6)}
              </React.Fragment>
            );
          }
          if (s.k === 'tee') return <View key={i} style={{ position: 'absolute', left: px(s.x) - 3, top: py(s.y) - 6, width: 6, height: 12, borderRadius: 2, backgroundColor: c.accent }} />;
          if (s.k === 'marker') {
            return (
              <React.Fragment key={i}>
                <View style={{ position: 'absolute', left: px(s.x) - 6, top: py(s.y) - 6, width: 12, height: 12, borderRadius: 3, backgroundColor: c.accent }} />
                {tag(s, i, 12, -6)}
              </React.Fragment>
            );
          }
          return (
            <React.Fragment key={i}>
              <View style={{ position: 'absolute', left: px(s.x) - 6, top: py(s.y) - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: c.text, borderWidth: 1, borderColor: c.line }} />
              {tag(s, i, 10, -6)}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

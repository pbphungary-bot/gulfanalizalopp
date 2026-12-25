import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Cue, FORM_CUES, joints, Mark, poseFor } from '../domain/formCues';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { Chip, ChipRow } from './ui';
import { FormFigure3D } from './FormFigure3D';

// A picture on a dark panel, so these colours stay the same in light and dark mode.
const PANEL = '#1B2230';
const MAT = '#2A3344';
const BODY = '#DDE3EA';
const SKIN_SHADE = '#B9C2CE';
const RED = '#FF4D4D';
const GREEN = '#7CE05A';
const PLATE = '#0E131C';

type P = [number, number];

/**
 * Side-view stick figure for one cue at a time: wrong (red) and right (green), alternating until the player taps.
 * Shown only for exercises that have cues in `FORM_CUES`. A general technique picture, not a reading of the player.
 */
export function FormCheck({ exId }: { exId: string }) {
  const { c } = useTheme();
  const { t } = useI18n();
  const set = FORM_CUES[exId];
  const [cueIdx, setCueIdx] = useState(0);
  const [wrong, setWrong] = useState(true);
  const [auto, setAuto] = useState(true);
  const [w, setW] = useState(0);
  const [d3, setD3] = useState(false);

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => setWrong((x) => !x), 1800);
    return () => clearInterval(id);
  }, [auto]);

  if (!set) return null;
  const cue: Cue = set.cues[cueIdx];
  const pose = poseFor(set, cue, wrong);
  const j = joints(pose);
  const tone = wrong ? RED : GREEN;
  const h = w * 0.8;
  const px = (p: P): P => [(p[0] / 100) * w, (p[1] / 100) * h];

  const seg = (a: P, b: P, thick: number, color: string, key: string, opacity = 1) => {
    const [x1, y1] = px(a), [x2, y2] = px(b);
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    return (
      <View
        key={key}
        pointerEvents="none"
        style={{
          position: 'absolute', left: (x1 + x2) / 2 - len / 2, top: (y1 + y2) / 2 - thick / 2, width: len, height: thick,
          borderRadius: thick / 2, backgroundColor: color, opacity, transform: [{ rotate: `${ang}rad` }],
        }}
      />
    );
  };
  const disc = (p: P, d: number, color: string, key: string, extra: object = {}) => {
    const [x, y] = px(p);
    return <View key={key} pointerEvents="none" style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: color, ...extra }} />;
  };

  const limb = w * 0.05;
  const trunk = w * 0.085;
  const glow = (mark: Mark) => {
    const g = w * 0.05;
    switch (mark) {
      case 'spine':
        return [seg(j.hip, j.mid, g, tone, 'g1', 0.55), seg(j.mid, j.shoulder, g, tone, 'g2', 0.55)];
      case 'neck':
        return [seg(j.shoulder, j.head, g, tone, 'g1', 0.6), disc(j.head, w * 0.17, tone, 'g2', { opacity: 0.35 })];
      case 'knee':
        return [seg(j.hip, j.knee, g, tone, 'g1', 0.55), seg(j.knee, j.ankle, g, tone, 'g2', 0.55)];
      case 'bar':
        return [disc(j.hand, w * 0.2, tone, 'g1', { opacity: 0.4 }), seg(j.knee, j.hand, w * 0.012, tone, 'g2', 0.9)];
    }
  };

  const key = `form.${exId}.${cue.id}`;
  return (
    <View accessible accessibilityLabel={`${t(`${key}.name`)}: ${t(wrong ? `${key}.wrong` : `${key}.right`)}`}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>{t('form.title')}</Text>
      <ChipRow>
        {set.cues.map((q, i) => (
          <Chip key={q.id} label={t(`form.${exId}.${q.id}.name`)} selected={i === cueIdx} onPress={() => setCueIdx(i)} />
        ))}
      </ChipRow>
      {d3 ? (
        <View style={{ marginTop: 6, borderRadius: 14, borderWidth: 2, borderColor: tone, overflow: 'hidden' }}>
          <FormFigure3D pose={pose} mark={cue.mark} tone={tone} />
        </View>
      ) : (
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ width: '100%', height: w ? h : undefined, aspectRatio: w ? undefined : 1.25, backgroundColor: PANEL, borderRadius: 12, overflow: 'hidden', marginTop: 6, borderWidth: 2, borderColor: tone }}
      >
        {w > 0 && (
          <>
            {seg([6, 90], [94, 90], w * 0.03, MAT, 'mat')}
            {seg(j.ankle, j.toe, limb * 0.9, SKIN_SHADE, 'foot')}
            {seg(j.ankle, j.knee, limb, SKIN_SHADE, 'shin')}
            {seg(j.knee, j.hip, limb * 1.15, BODY, 'thigh')}
            {seg(j.hip, j.mid, trunk, BODY, 'back1')}
            {seg(j.mid, j.shoulder, trunk, BODY, 'back2')}
            {seg(j.shoulder, j.head, limb * 0.9, SKIN_SHADE, 'neckseg')}
            {seg(j.shoulder, j.hand, limb * 0.8, SKIN_SHADE, 'arm')}
            {disc(j.head, w * 0.115, BODY, 'head')}
            {disc(j.knee, limb * 1.2, BODY, 'kneecap')}
            {glow(cue.mark)}
            {disc(j.hand, w * 0.11, PLATE, 'plate', { borderWidth: 3, borderColor: GREEN })}
            <View pointerEvents="none" style={{ position: 'absolute', left: 8, top: 8 }}>
              <Text style={{ backgroundColor: tone, color: '#0B0F16', fontWeight: '900', fontSize: 13, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' }}>
                {wrong ? `✗ ${t('form.wrong')}` : `✓ ${t('form.right')}`}
              </Text>
            </View>
          </>
        )}
      </View>
      )}
      <ChipRow>
        <Chip label={d3 ? t('view3d.off') : t('view3d.on')} onPress={() => setD3((x) => !x)} />
        <Chip label={`✗ ${t('form.wrong')}`} selected={wrong} onPress={() => { setAuto(false); setWrong(true); }} />
        <Chip label={`✓ ${t('form.right')}`} selected={!wrong} onPress={() => { setAuto(false); setWrong(false); }} />
        {!auto && <Chip label={t('form.play')} onPress={() => setAuto(true)} />}
      </ChipRow>
      <Text style={{ color: tone === RED ? c.text : c.text, fontSize: 15, marginTop: 4 }}>{t(wrong ? `${key}.wrong` : `${key}.right`)}</Text>
      <Text style={{ color: c.muted, fontSize: 12, marginTop: 4 }}>{t('form.note')}</Text>
    </View>
  );
}

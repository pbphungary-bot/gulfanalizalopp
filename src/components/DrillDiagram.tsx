import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { DIAGRAMS, DIAGRAM_NOTES, Shape, ZoneTone } from '../domain/drillDiagrams';
import { drillNumbers } from '../domain/drills';
import { drillMotion, frameAt, pictureOf, type Frame, type Motion } from '../domain/scene3d';
import type { Drill } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { DrillDiagram3D } from './DrillDiagram3D';
import { Chip, ChipRow } from './ui';

// A top view is a picture of grass, so these colours stay the same in dark and light mode.
const TURF = '#2D6A3E';
const TONES: Record<ZoneTone, string> = { fairway: '#3F8B54', green: '#63B26E', teebox: '#8CCB7E', face: '#C9CED6' };
const WHITE = '#FFFFFF';
const ORANGE = '#FF8A1F';
const RED = '#D93636';
const PILL_W = 190;

/** Top-view picture of how to lay out a drill, drawn with plain Views. Nothing is shown for drills without a layout. */
export function DrillDiagram({ drill, label }: { drill: Drill; label?: string }) {
  const { c } = useTheme();
  const { t, system } = useI18n();
  const [w, setW] = useState(0);
  const [d3, setD3] = useState(false);
  const shapes = DIAGRAMS[drill.id];
  const motion = useMemo(() => (shapes ? drillMotion(drill.id, shapes) : null), [drill.id, shapes]);
  const [leg, setLeg] = useState(-1);
  if (!shapes) return null;
  // loose balls that have already been played in this round of the loop are lifted from their start spots
  const played = new Set<number>(motion && leg >= 0 ? motion.legs.slice(0, leg + 1).map((l) => l.fromShape) : []);
  const h = w * 0.64;
  const nums = drillNumbers(drill, system);
  const px = (x: number) => (x / 100) * w;
  const py = (y: number) => (y / 100) * h;

  const labelOf = (s: Shape) => {
    if (!s.label) return null;
    const n = s.p ? nums[s.p] : undefined;
    return t(s.label, { ...nums, n: n ?? '', u: s.unit === 's' ? nums.s : nums.u });
  };
  /** A label on its own dark tag, so it never fights with the picture under it. */
  const pill = (text: string, left: number, top: number, align: 'flex-start' | 'center' | 'flex-end', key: string) => (
    <View key={key} pointerEvents="none" style={{ position: 'absolute', left, top, width: PILL_W, alignItems: align }}>
      <Text style={{ backgroundColor: 'rgba(8,20,14,0.78)', color: WHITE, fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' }}>{text}</Text>
    </View>
  );
  /** Label beside a point shape (`r` right, `l` left, `t` above, `b` below), `off` px clear of its edge. */
  const tag = (s: Shape, i: number, off: number) => {
    const l = labelOf(s);
    if (!l) return null;
    const at = s.at ?? 'r';
    const x = px(s.x), y = py(s.y);
    if (at === 'l') return pill(l, x - off - PILL_W, y - 9, 'flex-end', `t${i}`);
    if (at === 't') return pill(l, x - PILL_W / 2, y - off - 20, 'center', `t${i}`);
    if (at === 'b') return pill(l, x - PILL_W / 2, y + off + 2, 'center', `t${i}`);
    return pill(l, x + off, y - 9, 'flex-start', `t${i}`);
  };
  /** Label above the middle of a line. */
  const midTag = (s: Shape, i: number) => {
    const l = labelOf(s);
    if (!l) return null;
    return pill(l, px((s.x + (s.x2 ?? s.x)) / 2) - PILL_W / 2, py((s.y + (s.y2 ?? s.y)) / 2) - 24, 'center', `m${i}`);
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
  const dot = (x: number, y: number, d: number, color: string, key: string, extra: object = {}) => (
    <View key={key} style={{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d / 2, backgroundColor: color, ...extra }} />
  );

  return (
    <View accessible accessibilityLabel={label ?? t('diagram.title')}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>{t('diagram.title')}</Text>
      <ChipRow>
        <Chip label={d3 ? t('view3d.off') : t('view3d.on')} onPress={() => setD3((x) => !x)} />
      </ChipRow>
      {d3 ? <DrillDiagram3D drill={drill} /> : (
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ width: '100%', height: h || 160, borderRadius: 14, backgroundColor: TURF, overflow: 'hidden' }}
      >
        {w > 0 && shapes.map((s, i) => {
          const x = px(s.x), y = py(s.y);
          if (played.has(i)) return <React.Fragment key={i}>{tag(s, i, 14)}</React.Fragment>; // only its label stays
          switch (s.k) {
            case 'zone': {
              const x2 = px(s.x2 ?? s.x), y2 = py(s.y2 ?? s.y);
              const l = labelOf(s);
              return (
                <React.Fragment key={i}>
                  <View style={{ position: 'absolute', left: x, top: y, width: x2 - x, height: y2 - y, backgroundColor: TONES[s.tone ?? 'fairway'], borderRadius: s.tone === 'green' ? 24 : s.tone === 'face' ? 14 : 4, borderWidth: s.tone === 'face' ? 2 : 0, borderColor: '#8A93A0' }} />
                  {l ? pill(l, x + 2, y + 4, 'flex-start', `z${i}`) : null}
                </React.Fragment>
              );
            }
            case 'line': return <React.Fragment key={i}>{segment(s, 3, WHITE, `s${i}`)}{midTag(s, i)}</React.Fragment>;
            case 'stick':
              return (
                <React.Fragment key={i}>
                  {segment(s, 4, WHITE, `s${i}`)}
                  {dot(x, y, 9, RED, `sd${i}`)}
                  {tag({ ...s, x: s.x2 ?? s.x, y: s.y2 ?? s.y }, i, 8)}
                </React.Fragment>
              );
            case 'club':
              return (
                <React.Fragment key={i}>
                  {segment(s, 6, '#C7CCD4', `c${i}`)}
                  {dot(px(s.x2 ?? s.x), py(s.y2 ?? s.y), 12, '#7B8491', `ch${i}`)}
                  {tag({ ...s, y: (s.y + (s.y2 ?? s.y)) / 2 }, i, 8)}
                </React.Fragment>
              );
            case 'dim': {
              const x2 = px(s.x2 ?? s.x), y2 = py(s.y2 ?? s.y);
              const horiz = Math.abs(x2 - x) >= Math.abs(y2 - y);
              const tick = (tx: number, ty: number, k: string) => (
                <View key={k} style={{ position: 'absolute', left: tx - (horiz ? 1 : 6), top: ty - (horiz ? 6 : 1), width: horiz ? 2 : 12, height: horiz ? 12 : 2, backgroundColor: WHITE }} />
              );
              return <React.Fragment key={i}>{segment(s, 2, WHITE, `d${i}`)}{tick(x, y, `da${i}`)}{tick(x2, y2, `db${i}`)}{midTag(s, i)}</React.Fragment>;
            }
            case 'arrow': {
              const x2 = px(s.x2 ?? s.x), y2 = py(s.y2 ?? s.y);
              const len = Math.hypot(x2 - x, y2 - y);
              const ang = Math.atan2(y2 - y, x2 - x);
              const n = Math.max(0, Math.floor((len - 10) / 10));
              const dots = [];
              for (let k = 0; k <= n; k++) {
                const f = (k * 10) / len;
                dots.push(dot(x + (x2 - x) * f, y + (y2 - y) * f, 4, WHITE, `ad${i}_${k}`));
              }
              const cx = x2 - Math.cos(ang) * 5, cy = y2 - Math.sin(ang) * 5;
              return (
                <React.Fragment key={i}>
                  {dots}
                  <View style={{
                    position: 'absolute', left: cx - 6, top: cy - 5, width: 0, height: 0,
                    borderLeftWidth: 6, borderRightWidth: 6, borderBottomWidth: 11,
                    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: WHITE,
                    transform: [{ rotate: `${ang + Math.PI / 2}rad` }],
                  }} />
                  {midTag(s, i)}
                </React.Fragment>
              );
            }
            case 'target': {
              const r = ((s.r ?? 5) / 100) * w;
              return (
                <React.Fragment key={i}>
                  {dot(x, y, r * 2, WHITE, `tr0_${i}`)}
                  {dot(x, y, r * 1.4, RED, `tr1_${i}`)}
                  {dot(x, y, r * 0.7, WHITE, `tr2_${i}`)}
                  {dot(x, y, r * 0.3, RED, `tr3_${i}`)}
                  {tag(s, i, r + 6)}
                </React.Fragment>
              );
            }
            case 'cone':
              return (
                <React.Fragment key={i}>
                  {dot(x, y, 16, ORANGE, `co${i}`, { borderWidth: 3, borderColor: WHITE })}
                  {tag(s, i, 12)}
                </React.Fragment>
              );
            case 'hole':
              return (
                <React.Fragment key={i}>
                  {dot(x, y, 16, '#101010', `h${i}`, { borderWidth: 2, borderColor: WHITE })}
                  <View style={{ position: 'absolute', left: x, top: y - 26, width: 2, height: 26, backgroundColor: WHITE }} />
                  <View style={{ position: 'absolute', left: x + 2, top: y - 26, width: 14, height: 9, backgroundColor: RED }} />
                  {tag(s, i, 20)}
                </React.Fragment>
              );
            case 'tee':
              // a golf tee seen from above: the round cup on top, with the dimple in the middle
              return (
                <React.Fragment key={i}>
                  {dot(x, y, 15, '#F4E3B5', `te${i}`, { borderWidth: 2, borderColor: '#B58B4A' })}
                  {dot(x, y, 5, '#B58B4A', `td${i}`)}
                  {tag(s, i, 11)}
                </React.Fragment>
              );
            case 'towel':
              return (
                <React.Fragment key={i}>
                  <View style={{ position: 'absolute', left: x - 22, top: y - 11, width: 44, height: 22, borderRadius: 3, backgroundColor: '#4F8DD6', borderWidth: 2, borderColor: WHITE }} />
                  {tag(s, i, 26)}
                </React.Fragment>
              );
            case 'cover':
              return (
                <React.Fragment key={i}>
                  <View style={{ position: 'absolute', left: x - 13, top: y - 15, width: 26, height: 30, borderRadius: 13, backgroundColor: '#8E2B2B', borderWidth: 2, borderColor: WHITE }} />
                  {tag(s, i, 18)}
                </React.Fragment>
              );
            case 'mark':
              return (
                <React.Fragment key={i}>
                  {dot(x, y, 14, RED, `mk${i}`, { borderWidth: 2, borderColor: WHITE })}
                  {tag(s, i, 10)}
                </React.Fragment>
              );
            default:
              return (
                <React.Fragment key={i}>
                  <View style={{ position: 'absolute', left: x - 8, top: y - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: WHITE, borderWidth: 1.5, borderColor: '#5C6670', alignItems: 'center', justifyContent: 'center' }}>
                    {s.text ? <Text style={{ fontSize: 9, fontWeight: '800', color: '#20262C' }}>{s.text}</Text> : null}
                  </View>
                  {tag(s, i, 14)}
                </React.Fragment>
              );
          }
        })}
        {w > 0 && motion && <Mover motion={motion} w={w} h={h} onLeg={setLeg} />}
      </View>
      )}
      {(DIAGRAM_NOTES[drill.id] ?? []).map((k) => (
        <Text key={k} style={{ color: c.text, fontSize: 13, marginTop: 4 }}>{t(k, { ...nums, u: nums.u, s: nums.s })}</Text>
      ))}
    </View>
  );
}

/** The ball (and, for putting, a putter head) moving along the path the picture already draws: an illustration, not a result. */
function Mover({ motion, w, h, onLeg }: { motion: Motion; w: number; h: number; onLeg: (leg: number) => void }) {
  const [f, setF] = useState<Frame>(() => frameAt(motion, 0));
  const last = useRef(-2);
  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => {
      const fr = frameAt(motion, (Date.now() - t0) / 1000);
      setF(fr);
      if (fr.leg !== last.current) { last.current = fr.leg; onLeg(fr.leg); }
    }, 33);
    return () => clearInterval(id);
  }, [motion, onLeg]);
  const at = (x: number, z: number) => { const p = pictureOf(x, z); return { x: (p.x / 100) * w, y: (p.y / 100) * h }; };
  const unit = w * 0.1; // one world unit in pixels
  const leg = motion.legs[f.leg];
  const ball = at(f.ball.x, f.ball.z);
  const size = 16 * (1 + Math.max(0, f.ball.y - 0.13) * 0.45);
  let putter: React.ReactNode = null;
  if (f.headAlong != null) {
    const dx = leg.to.x - leg.from.x, dz = leg.to.z - leg.from.z;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len;
    const hc = at(leg.from.x + ux * f.headAlong, leg.from.z + uz * f.headAlong);
    const ang = Math.atan2(uz, ux);
    const tail = at(leg.from.x + ux * (f.headAlong - 0.6) + -uz * 0.55, leg.from.z + uz * (f.headAlong - 0.6) + ux * 0.55);
    const sl = Math.hypot(tail.x - hc.x, tail.y - hc.y);
    const sa = Math.atan2(tail.y - hc.y, tail.x - hc.x);
    putter = (
      <>
        <View pointerEvents="none" style={{ position: 'absolute', left: (hc.x + tail.x) / 2 - sl / 2, top: (hc.y + tail.y) / 2 - 1, width: sl, height: 2, backgroundColor: '#D8DDE4', transform: [{ rotate: `${sa}rad` }] }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: hc.x - unit * 0.35, top: hc.y - 3, width: unit * 0.7, height: 6, borderRadius: 2, backgroundColor: '#9AA3AF', borderWidth: 1, borderColor: WHITE, transform: [{ rotate: `${ang + Math.PI / 2}rad` }] }} />
      </>
    );
  }
  return (
    <>
      {putter}
      {f.ballVisible && (
        <View pointerEvents="none" style={{ position: 'absolute', left: ball.x - size / 2, top: ball.y - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: WHITE, borderWidth: 1.5, borderColor: '#5C6670' }} />
      )}
    </>
  );
}

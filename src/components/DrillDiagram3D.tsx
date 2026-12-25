import React, { useMemo, useRef } from 'react';
import { Text } from 'react-native';
import type * as THREE from 'three';
import { DIAGRAMS, Shape, ZoneTone } from '../domain/drillDiagrams';
import { drillNumbers } from '../domain/drills';
import { BALL_R, drillMotion, floorPoint, frameAt, WORLD } from '../domain/scene3d';
import type { Drill } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { GLScene, type SceneApi, type SceneLabel } from './GLScene';

const TURF = 0x2d6a3e;
const TONES: Record<ZoneTone, number> = { fairway: 0x3f8b54, green: 0x63b26e, teebox: 0x8ccb7e, face: 0xc9ced6 };

/** Same layout data as the flat top view, drawn as a 3D scene you can turn, with the ball (and putter) moving along the drawn path. */
export function DrillDiagram3D({ drill }: { drill: Drill }) {
  const { t, system } = useI18n();
  const { c } = useTheme();
  const shapes = DIAGRAMS[drill.id];
  const motion = useMemo(() => (shapes ? drillMotion(drill.id, shapes) : null), [drill.id, shapes]);
  const rig = useRef<{ ball: THREE.Mesh; head: THREE.Group | null; statics: Map<number, THREE.Mesh> } | null>(null);
  const clock = useRef(0);
  if (!shapes) return null;
  const nums = drillNumbers(drill, system);
  const labels: SceneLabel[] = [];
  for (const s of shapes) {
    if (!s.label) continue;
    const n = s.p ? nums[s.p] : undefined;
    const text = t(s.label, { ...nums, n: n ?? '', u: s.unit === 's' ? nums.s : nums.u });
    const p = floorPoint(s.x, s.y);
    const q = floorPoint(s.x2 ?? s.x, s.y2 ?? s.y);
    if (s.k === 'zone') labels.push({ at: [Math.min(p.x, q.x) + 0.9, 0.05, Math.min(p.z, q.z) + 0.2], text });
    else if (['line', 'dim', 'arrow', 'club', 'stick'].includes(s.k)) labels.push({ at: [(p.x + q.x) / 2, 0.9, (p.z + q.z) / 2 - 0.1], text });
    else {
      const dx = s.at === 'r' ? 0.5 : s.at === 'l' ? -0.5 : 0;
      labels.push({ at: [p.x + dx, 1.25, p.z + (s.at === 't' ? -0.4 : s.at === 'b' ? 0.4 : 0)], text });
    }
  }

  const build = (api: SceneApi) => {
    const statics = buildDrillScene(api, shapes);
    const T = api.THREE;
    clock.current = 0;
    if (!motion) { rig.current = null; return; }
    const ball = new T.Mesh(new T.SphereGeometry(BALL_R, 16, 12), new T.MeshLambertMaterial({ color: 0xffffff }));
    api.content.add(ball);
    let head: THREE.Group | null = null;
    if (motion.putter) {
      head = new T.Group();
      const face = new T.Mesh(new T.BoxGeometry(0.5, 0.08, 0.12), new T.MeshLambertMaterial({ color: 0x9aa3af }));
      face.position.y = 0.04;
      const shaft = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 1.3, 8), new T.MeshLambertMaterial({ color: 0xd8dde4 }));
      shaft.position.set(0, 0.7, -0.22);
      shaft.rotation.x = -0.3;
      head.add(face, shaft);
      api.content.add(head);
    }
    rig.current = { ball, head, statics };
  };

  const onFrame = (dt: number) => {
    const r = rig.current;
    if (!r || !motion) return;
    clock.current += dt;
    const f = frameAt(motion, clock.current);
    r.ball.position.set(f.ball.x, f.ball.y, f.ball.z);
    r.ball.visible = f.ballVisible;
    // balls already played in this round of the loop are gone from their start spots; the others wait there
    motion.legs.forEach((l, k) => { const m = r.statics.get(l.fromShape); if (m) m.visible = k > f.leg; });
    const leg = motion.legs[f.leg];
    if (r.head && f.headAlong != null) {
      const dx = leg.to.x - leg.from.x, dz = leg.to.z - leg.from.z;
      const len = Math.hypot(dx, dz) || 1;
      r.head.position.set(leg.from.x + (dx / len) * f.headAlong, BALL_R * 0.3, leg.from.z + (dz / len) * f.headAlong);
      r.head.rotation.y = Math.atan2(dx, dz);
    }
  };

  return (
    <>
      <GLScene
        height={260}
        background="#1B2A22"
        radius={13}
        elevation={55}
        build={build}
        buildKey={drill.id}
        onFrame={onFrame}
        labels={labels}
        label={t('diagram.title')}
      />
      <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>{t('view3d.scale')}</Text>
    </>
  );
}

/** Draws the layout. Returns the loose balls by shape index, so the animation can lift the one being played. */
function buildDrillScene({ THREE: T, content }: SceneApi, shapes: Shape[]): Map<number, THREE.Mesh> {
  const statics = new Map<number, THREE.Mesh>();
  const mat = (color: number) => new T.MeshLambertMaterial({ color });
  const add = (m: THREE.Object3D) => { content.add(m); return m; };
  const floor = new T.Mesh(new T.BoxGeometry(14, 0.1, 10), mat(TURF));
  floor.position.y = -0.06;
  add(floor);

  /** A box lying along the line from a to b. */
  const seg = (a: Shape, b: { x: number; y: number }, thick: number, high: number, color: number, lift = 0) => {
    const p = floorPoint(a.x, a.y), q = floorPoint(b.x, b.y);
    const len = Math.max(0.01, Math.hypot(q.x - p.x, q.z - p.z));
    const m = new T.Mesh(new T.BoxGeometry(len, high, thick), mat(color));
    m.position.set((p.x + q.x) / 2, high / 2 + lift, (p.z + q.z) / 2);
    m.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x);
    return add(m);
  };
  const disc = (x: number, z: number, r: number, high: number, color: number, lift = 0) => {
    const m = new T.Mesh(new T.CylinderGeometry(r, r, high, 24), mat(color));
    m.position.set(x, high / 2 + lift, z);
    return add(m);
  };

  shapes.forEach((s, i) => {
    const p = floorPoint(s.x, s.y);
    const e = { x: s.x2 ?? s.x, y: s.y2 ?? s.y };
    const lift = 0.005 * i; // later shapes sit a hair above earlier ones, so zones never flicker
    switch (s.k) {
      case 'zone': {
        const q = floorPoint(e.x, e.y);
        const m = new T.Mesh(new T.BoxGeometry(Math.abs(q.x - p.x), 0.04, Math.abs(q.z - p.z)), mat(TONES[s.tone ?? 'fairway']));
        m.position.set((p.x + q.x) / 2, 0.02 + lift, (p.z + q.z) / 2);
        add(m);
        break;
      }
      case 'line': seg(s, e, 0.05, 0.03, 0xffffff, lift); break;
      case 'dim':
        seg(s, e, 0.04, 0.03, 0xffffff, lift);
        for (const pt of [s, e]) { const q = floorPoint(pt.x, pt.y); disc(q.x, q.z, 0.06, 0.25, 0xffffff); }
        break;
      case 'arrow': {
        const q = floorPoint(e.x, e.y);
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const n = Math.max(1, Math.floor(len / 0.35));
        for (let k = 0; k < n; k++) disc(p.x + ((q.x - p.x) * k) / n, p.z + ((q.z - p.z) * k) / n, 0.05, 0.03, 0xffffff, 0.04);
        const head = new T.Mesh(new T.ConeGeometry(0.16, 0.34, 12), mat(0xffffff));
        head.rotation.x = Math.PI / 2; // the cone's tip now points along +z of its group
        const g = new T.Group();
        g.position.set(q.x, 0.1, q.z);
        g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); // turn +z toward the arrow's direction
        g.add(head);
        add(g);
        break;
      }
      case 'stick': {
        seg(s, e, 0.07, 0.07, 0xffffff, lift);
        const q = floorPoint(e.x, e.y);
        disc(q.x, q.z, 0.12, 0.12, 0xd93636);
        break;
      }
      case 'club': {
        seg(s, e, 0.09, 0.09, 0xc7ccd4, lift);
        const q = floorPoint(e.x, e.y);
        const head = new T.Mesh(new T.BoxGeometry(0.4, 0.14, 0.22), mat(0x7b8491));
        head.position.set(q.x, 0.08, q.z);
        add(head);
        break;
      }
      case 'target': {
        const r = ((s.r ?? 5) * WORLD);
        [[1, 0xffffff], [0.7, 0xd93636], [0.35, 0xffffff], [0.15, 0xd93636]].forEach(([f, col], k) => disc(p.x, p.z, r * (f as number), 0.04 + k * 0.01, col as number, lift));
        break;
      }
      case 'cone': {
        const m = new T.Mesh(new T.ConeGeometry(0.2, 0.55, 16), mat(0xff8a1f));
        m.position.set(p.x, 0.28, p.z);
        add(m);
        break;
      }
      case 'hole': {
        disc(p.x, p.z, 0.16, 0.05, 0x101010, lift);
        const pole = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1.3, 8), mat(0xffffff));
        pole.position.set(p.x, 0.65, p.z);
        add(pole);
        const flag = new T.Mesh(new T.BoxGeometry(0.34, 0.22, 0.02), mat(0xd93636));
        flag.position.set(p.x + 0.18, 1.18, p.z);
        add(flag);
        break;
      }
      case 'tee': {
        // a golf tee: a thin shaft with a pointed end and a cup on top (drawn a little larger than life so it can be seen)
        const wood = mat(0xf4e3b5);
        const shaft = new T.Mesh(new T.CylinderGeometry(0.03, 0.015, 0.42, 10), wood);
        shaft.position.set(p.x, 0.21, p.z);
        const cup = new T.Mesh(new T.CylinderGeometry(0.15, 0.035, 0.09, 16), wood);
        cup.position.set(p.x, 0.44, p.z);
        add(shaft); add(cup);
        break;
      }
      case 'towel': {
        const m = new T.Mesh(new T.BoxGeometry(0.9, 0.05, 0.5), mat(0x4f8dd6));
        m.position.set(p.x, 0.04 + lift, p.z);
        add(m);
        break;
      }
      case 'cover': {
        const m = new T.Mesh(new T.CylinderGeometry(0.22, 0.28, 0.6, 16), mat(0x8e2b2b));
        m.position.set(p.x, 0.3, p.z);
        add(m);
        break;
      }
      case 'mark': disc(p.x, p.z, 0.14, 0.05, 0xd93636, lift); break;
      default: {
        // ball
        const m = new T.Mesh(new T.SphereGeometry(BALL_R, 16, 12), mat(0xffffff));
        m.position.set(p.x, BALL_R, p.z);
        add(m);
        statics.set(i, m);
      }
    }
  });
  return statics;
}

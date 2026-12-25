import React from 'react';
import { Text } from 'react-native';
import type * as THREE from 'three';
import { DIAGRAMS, Shape, ZoneTone } from '../domain/drillDiagrams';
import { drillNumbers } from '../domain/drills';
import { floorPoint, WORLD } from '../domain/scene3d';
import type { Drill } from '../domain/types';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';
import { GLScene, type SceneApi } from './GLScene';

const TURF = 0x2d6a3e;
const TONES: Record<ZoneTone, number> = { fairway: 0x3f8b54, green: 0x63b26e, teebox: 0x8ccb7e, face: 0xc9ced6 };

/** Same layout data as the flat top view, drawn as a 3D scene you can turn. Labels are listed under it. */
export function DrillDiagram3D({ drill }: { drill: Drill }) {
  const { t, system } = useI18n();
  const { c } = useTheme();
  const shapes = DIAGRAMS[drill.id];
  if (!shapes) return null;
  const nums = drillNumbers(drill, system);
  const labels: string[] = [];
  for (const s of shapes) {
    if (!s.label) continue;
    const n = s.p ? nums[s.p] : undefined;
    const text = t(s.label, { n: n ?? '', u: s.unit === 's' ? nums.s : nums.u });
    if (!labels.includes(text)) labels.push(text);
  }
  return (
    <>
      <GLScene
        height={260}
        background="#1B2A22"
        radius={13}
        elevation={55}
        build={(api) => buildDrillScene(api, shapes)}
        buildKey={drill.id}
        label={t('diagram.title')}
      />
      {labels.length > 0 && <Text style={{ color: c.muted, fontSize: 12, marginTop: 2 }}>{labels.join('  ·  ')}</Text>}
    </>
  );
}

function buildDrillScene({ THREE: T, content }: SceneApi, shapes: Shape[]) {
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
      case 'tee': disc(p.x, p.z, 0.1, 0.22, 0xf2d16b); break;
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
        const m = new T.Mesh(new T.SphereGeometry(0.13, 16, 12), mat(0xffffff));
        m.position.set(p.x, 0.13, p.z);
        add(m);
      }
    }
  });
}

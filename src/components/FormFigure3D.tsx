import React, { useRef } from 'react';
import * as THREE from 'three';
import { useI18n } from '../i18n';
import { joints, type Joints, type Mark, type Pose } from '../domain/formCues';
import { lerpPose, MARKED_PARTS, sidePoint, type Part } from '../domain/scene3d';
import { GLScene, type SceneApi } from './GLScene';

const BODY = 0xdde3ea;
const SHADE = 0xb9c2ce;
const MAT = 0x2a3344;
const PLATE = 0x0e131c;

type JName = keyof Joints;
/** Each body part joins two joints; `r` is its thickness in world units. */
const PARTS: { key: Part; a: JName; b: JName; r: number; color: number }[] = [
  { key: 'foot', a: 'ankle', b: 'toe', r: 0.22, color: SHADE },
  { key: 'shin', a: 'ankle', b: 'knee', r: 0.25, color: SHADE },
  { key: 'thigh', a: 'knee', b: 'hip', r: 0.3, color: BODY },
  { key: 'back1', a: 'hip', b: 'mid', r: 0.4, color: BODY },
  { key: 'back2', a: 'mid', b: 'shoulder', r: 0.4, color: BODY },
  { key: 'neck', a: 'shoulder', b: 'head', r: 0.2, color: SHADE },
  { key: 'arm', a: 'shoulder', b: 'hand', r: 0.2, color: SHADE },
];

/**
 * The side-view stick figure of `FormCheck` as a 3D figure you can turn. It uses the same `joints()` geometry and poses,
 * so it shows exactly the same technique cue, only from any side. A general technique picture, not coach reviewed.
 */
export function FormFigure3D({ pose, mark, tone }: { pose: Pose; mark: Mark; tone: string }) {
  const { t } = useI18n();
  const goal = useRef(pose);
  goal.current = pose;
  const shown = useRef(pose);
  const parts = useRef<{ key: Part; a: JName; b: JName; mesh: THREE.Mesh }[]>([]);
  const extras = useRef<{ head?: THREE.Mesh; plate?: THREE.Group; bar?: THREE.Mesh; marked?: Set<Part>; toneColor?: number }>({});
  const world = (p: [number, number]) => { const w = sidePoint(p[0], p[1]); return [w.x, w.y, 0] as const; };

  const build = ({ THREE: T, content }: SceneApi) => {
    const toneColor = new T.Color(tone).getHex();
    const marked = new Set<Part>(MARKED_PARTS[mark]);
    parts.current = [];
    const floor = new T.Mesh(new T.BoxGeometry(9, 0.08, 3), new T.MeshLambertMaterial({ color: MAT }));
    floor.position.set(0, -0.04, 0);
    content.add(floor);
    for (const p of PARTS) {
      const m = new T.Mesh(new T.CylinderGeometry(p.r / 2, p.r / 2, 1, 16), new T.MeshLambertMaterial({ color: marked.has(p.key) ? toneColor : p.color }));
      content.add(m);
      parts.current.push({ key: p.key, a: p.a, b: p.b, mesh: m });
    }
    const head = new T.Mesh(new T.SphereGeometry(0.58, 20, 16), new T.MeshLambertMaterial({ color: marked.has('head') ? toneColor : BODY }));
    content.add(head);
    // the weight: a plate seen side on, on a bar across the hands
    const plate = new T.Group();
    const disc = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.14, 24), new T.MeshLambertMaterial({ color: PLATE }));
    disc.rotation.x = Math.PI / 2;
    const rim = new T.Mesh(new T.TorusGeometry(0.55, 0.05, 8, 28), new T.MeshLambertMaterial({ color: marked.has('bar') ? toneColor : 0x7ce05a }));
    plate.add(disc, rim);
    content.add(plate);
    const bar = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.8, 10), new T.MeshLambertMaterial({ color: marked.has('bar') ? toneColor : 0xc7ccd4 }));
    bar.rotation.x = Math.PI / 2;
    content.add(bar);
    extras.current = { head, plate, bar, marked, toneColor };
    shown.current = goal.current;
    place();
  };

  const place = () => {
    const j = joints(shown.current);
    const up = new THREE.Vector3(0, 1, 0);
    for (const p of parts.current) {
      const a = new THREE.Vector3(...world(j[p.a])), b = new THREE.Vector3(...world(j[p.b]));
      const d = b.clone().sub(a);
      const len = Math.max(0.001, d.length());
      p.mesh.position.copy(a).addScaledVector(d, 0.5);
      p.mesh.scale.set(1, len, 1);
      p.mesh.quaternion.setFromUnitVectors(up, d.normalize());
    }
    const { head, plate, bar } = extras.current;
    const [hx, hy] = world(j.head), [px, py] = world(j.hand);
    head?.position.set(hx, hy, 0);
    plate?.position.set(px, py, 0);
    bar?.position.set(px, py, 0);
  };

  // Ease toward the current pose, so wrong and right flow into each other instead of jumping.
  const onFrame = (dt: number) => {
    if (!parts.current.length) return;
    shown.current = lerpPose(shown.current, goal.current, 1 - Math.exp(-dt * 7));
    place();
  };

  return (
    <GLScene
      height={280}
      background="#1B2230"
      radius={13}
      target={[0, 3.2, 0]}
      elevation={12}
      build={build}
      buildKey={`${mark}|${tone}`}
      onFrame={onFrame}
      label={t('form.title')}
    />
  );
}

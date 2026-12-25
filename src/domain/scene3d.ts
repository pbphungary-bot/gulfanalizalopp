/**
 * Pure geometry for the 3D views (no React, no three.js). The 3D pictures are drawn from the same data as the flat ones:
 * drill layouts (`drillDiagrams.ts`) and form poses (`formCues.ts`). They add a viewpoint, never new facts.
 * World units: the 0-100 picture scale maps to 10 units, so 1 unit = 10 percent of the picture width.
 */
import type { Pose } from './formCues';

export const WORLD = 0.1;

/** Top-view point (x right, y down, 0-100) to the floor plane: x stays, y becomes depth (z). The centre is the origin. */
export const floorPoint = (x: number, y: number): { x: number; z: number } => ({ x: (x - 50) * WORLD, z: (y - 50) * WORLD * 0.64 });

/** The other way: a floor point back to picture coordinates (0-100), so a 2D picture can follow the 3D motion. */
export const pictureOf = (x: number, z: number): { x: number; y: number } => ({ x: x / WORLD + 50, y: z / (WORLD * 0.64) + 50 });

/** Side-view point of the form figure (x right, y down, floor at y = 90) to world x and height. */
export const sidePoint = (x: number, y: number): { x: number; y: number } => ({ x: (x - 50) * WORLD, y: (90 - y) * WORLD });

const POSE_KEYS: (keyof Pose)[] = ['shin', 'thigh', 'torso', 'arm', 'bend', 'neck'];

/** Moves each angle of `from` a fraction `f` (0-1) of the way to `to`. */
export function lerpPose(from: Pose, to: Pose, f: number): Pose {
  const k = Math.min(1, Math.max(0, f));
  const out = { ...from };
  for (const key of POSE_KEYS) out[key] = from[key] + (to[key] - from[key]) * k;
  return out;
}

/** Which body parts a cue lights up (same cues as the flat picture). */
export type Part = 'foot' | 'shin' | 'thigh' | 'back1' | 'back2' | 'neck' | 'arm' | 'head' | 'bar';
export const MARKED_PARTS: Record<'spine' | 'bar' | 'knee' | 'neck', Part[]> = {
  spine: ['back1', 'back2'],
  bar: ['bar', 'arm'],
  knee: ['thigh', 'shin'],
  neck: ['neck', 'head'],
};

// ---------------------------------------------------------------------------------------------------------------
// Drill motion: a ball (and, for putting drills, a putter) moves along the path the diagram already draws.
// It is only an illustration of the intended path: no result, speed or miss is invented or measured.
// ---------------------------------------------------------------------------------------------------------------
import type { Shape } from './drillDiagrams';

export interface Leg {
  from: { x: number; z: number };
  to: { x: number; z: number };
  /** The ball ends in the hole (it is hidden at the end). */
  holed: boolean;
  /** Index of the static ball shape this leg starts from (-1 when the diagram has none there). */
  fromShape: number;
}
export interface Motion {
  legs: Leg[];
  /** `roll` along the ground (putting) or `fly` in a low arc. */
  mode: 'roll' | 'fly';
  /** A putter head swings back and through (putting drills only). */
  putter: boolean;
}

const pct = (a: Shape, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const DEST_KINDS = ['hole', 'target', 'towel'];

/**
 * Works out the path from the drill's own picture: the arrow that starts at a ball, ending at the hole, target or towel
 * it points at. With no arrow, each ball goes to the hole, or the one ball goes to each target in turn.
 * Returns null for drills whose picture shows no ball path (face spray, for example).
 */
export function drillMotion(id: string, shapes: Shape[]): Motion | null {
  const idx = (k: string) => shapes.map((s, i) => ({ s, i })).filter((e) => e.s.k === k);
  const balls = idx('ball');
  const dests = shapes.filter((s) => DEST_KINDS.includes(s.k));
  const putting = id.startsWith('putt');
  const mode = putting ? 'roll' : 'fly';
  const mk = (a: { x: number; y: number }, fromShape: number, d: Shape | null, endAt: { x: number; y: number }): Leg => {
    const f = floorPoint(a.x, a.y);
    const t = d ? floorPoint(d.x, d.y) : floorPoint(endAt.x, endAt.y);
    return { from: f, to: t, holed: d?.k === 'hole', fromShape };
  };

  // 1. the arrow that starts at a ball
  let best: { arrow: Shape; ball: { s: Shape; i: number } | null; gap: number } | null = null;
  for (const a of shapes.filter((s) => s.k === 'arrow')) {
    for (const b of balls) {
      const gap = pct(b.s, a);
      if (gap < 20 && (!best || gap < best.gap)) best = { arrow: a, ball: b, gap };
    }
  }
  if (best) {
    const end = { x: best.arrow.x2 ?? best.arrow.x, y: best.arrow.y2 ?? best.arrow.y };
    let d: Shape | null = null;
    for (const c of dests) if (pct(c, end) < 14 && (!d || pct(c, end) < pct(d, end))) d = c;
    const start = best.ball ? best.ball.s : best.arrow;
    return { legs: [mk(start, best.ball ? best.ball.i : -1, d, end)], mode, putter: putting };
  }
  // 2. every ball to the hole
  const hole = dests.find((s) => s.k === 'hole');
  if (hole && balls.length) return { legs: balls.map((b) => mk(b.s, b.i, hole, hole)), mode, putter: putting };
  // 3. one ball to each target, nearest first
  const targets = dests.filter((s) => s.k === 'target').sort((a, b) => b.y - a.y);
  if (balls.length === 1 && targets.length) return { legs: targets.map((t) => mk(balls[0].s, balls[0].i, t, t)), mode, putter: false };
  return null;
}

const legLen = (l: Leg) => Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rollTime = (l: Leg) => clamp(legLen(l) / 3.2, 0.8, 3);
const flightTime = (l: Leg) => clamp(0.9 + legLen(l) * 0.12, 1.2, 2.4);
const ROLL = { hold: 0.5, back: 0.7, through: 0.28, follow: 0.25, rest: 0.7 };
const FLY = { hold: 0.6, rest: 0.9 };

export function legDuration(l: Leg, mode: Motion['mode']): number {
  return mode === 'roll' ? ROLL.hold + ROLL.back + ROLL.through + rollTime(l) + ROLL.rest : FLY.hold + flightTime(l) + FLY.rest;
}
export const motionDuration = (m: Motion): number => m.legs.reduce((s, l) => s + legDuration(l, m.mode), 0);

export const BALL_R = 0.13;
const REST = -0.35, BACK = -1.0, IMPACT = -0.18, FOLLOW = 0.32;
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

export interface Frame {
  leg: number;
  ball: { x: number; y: number; z: number };
  ballVisible: boolean;
  /** Putter head centre along the leg's direction, relative to the ball's start (negative = behind it); null = no putter. */
  headAlong: number | null;
}

/** State of the motion at time `t` seconds (it loops). */
export function frameAt(m: Motion, t: number): Frame {
  const total = motionDuration(m);
  let u = total > 0 ? ((t % total) + total) % total : 0;
  let i = 0;
  while (i < m.legs.length - 1 && u >= legDuration(m.legs[i], m.mode)) { u -= legDuration(m.legs[i], m.mode); i++; }
  const l = m.legs[i];
  const at = (p: number, lift = 0) => ({ x: l.from.x + (l.to.x - l.from.x) * p, y: BALL_R + lift, z: l.from.z + (l.to.z - l.from.z) * p });
  if (m.mode === 'roll') {
    const impact = ROLL.hold + ROLL.back + ROLL.through;
    const T = rollTime(l);
    let head: number;
    if (u < ROLL.hold) head = REST;
    else if (u < ROLL.hold + ROLL.back) head = REST + (BACK - REST) * easeInOut((u - ROLL.hold) / ROLL.back);
    else if (u < impact) { const k = (u - ROLL.hold - ROLL.back) / ROLL.through; head = BACK + (IMPACT - BACK) * k * k; }
    else head = IMPACT + (FOLLOW - IMPACT) * easeOut(clamp((u - impact) / ROLL.follow, 0, 1));
    const p = u < impact ? 0 : easeOut(clamp((u - impact) / T, 0, 1));
    const done = u >= impact + T;
    return { leg: i, ball: at(p), ballVisible: !(done && l.holed), headAlong: head };
  }
  const F = flightTime(l);
  const p = clamp((u - FLY.hold) / F, 0, 1);
  const H = Math.min(2.2, 0.3 + legLen(l) * 0.25);
  return { leg: i, ball: at(p, H * 4 * p * (1 - p)), ballVisible: true, headAlong: null };
}

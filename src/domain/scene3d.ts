/**
 * Pure geometry for the 3D views (no React, no three.js). The 3D pictures are drawn from the same data as the flat ones:
 * drill layouts (`drillDiagrams.ts`) and form poses (`formCues.ts`). They add a viewpoint, never new facts.
 * World units: the 0-100 picture scale maps to 10 units, so 1 unit = 10 percent of the picture width.
 */
import type { Pose } from './formCues';

export const WORLD = 0.1;

/** Top-view point (x right, y down, 0-100) to the floor plane: x stays, y becomes depth (z). The centre is the origin. */
export const floorPoint = (x: number, y: number): { x: number; z: number } => ({ x: (x - 50) * WORLD, z: (y - 50) * WORLD * 0.64 });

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

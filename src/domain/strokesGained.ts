import { BandEdges, FT_PER_M, M_PER_YD, UnitSystem, YD_PER_M } from './units';
import type { Lie, SgCategory, Shot } from './types';

/**
 * IMPORTANT: UNVERIFIED BASELINE.
 * The tables in baselineData.ts were supplied by the owner (tools/baseline/*.csv). They look like a tour-level
 * expected-strokes table, but their source, licence and the skill level they describe are NOT confirmed. Until
 * they are, the app keeps saying so and never presents the numbers as official. Against a tour-level baseline a
 * typical amateur scores well below zero in every category, so compare your own rounds with each other.
 */

import {
  FAIRWAY_FROM_YD, FAIRWAY_YD, GREEN_FT, ROUGH_FROM_YD, ROUGH_YD, SAND_FROM_YD, SAND_YD, TEE_FROM_YD, TEE_YD,
} from './baselineData';

/** Name and version of the expected-strokes table. Shown next to every strokes-gained number. */
export const SG_BASELINE = { id: 'owner-supplied-table', version: 2, validated: false } as const;

/** Linear interpolation in a table with one value per whole unit, starting at `from`. Clamped at both ends. */
function lookup(values: number[], from: number, x: number): number {
  const i = x - from;
  if (i <= 0) return values[0];
  if (i >= values.length - 1) return values[values.length - 1];
  const lo = Math.floor(i);
  return values[lo] + (values[lo + 1] - values[lo]) * (i - lo);
}

/** Expected strokes from a table position. Distance in yards, or feet on the green. */
function expectedFromTable(lie: Lie, dist: number): number {
  if (lie === 'holed') return 0;
  if (lie === 'green') return lookup(GREEN_FT, 1, dist);
  const fairway = lookup(FAIRWAY_YD, FAIRWAY_FROM_YD, dist);
  const rough = lookup(ROUGH_YD, ROUGH_FROM_YD, dist);
  switch (lie) {
    case 'tee':
      // The tee column starts at 100 yd; shorter par 3 tee shots use the fairway column.
      return dist >= TEE_FROM_YD ? lookup(TEE_YD, TEE_FROM_YD, dist) : fairway;
    case 'fairway':
      return fairway;
    case 'rough':
      return rough;
    case 'sand':
      return lookup(SAND_YD, SAND_FROM_YD, dist);
    // The table has no column for the lies below. These keep the earlier rough offsets on top of the table.
    case 'firstcut':
      return fairway + (dist < 100 ? 0.05 : 0.1);
    case 'fringe':
      return fairway + 0.02;
    case 'recovery':
      return fairway + 0.7;
    case 'penalty':
      return fairway + 0.3;
  }
}

/** Expected strokes to hole out from a position. Distance in metres. */
export function expectedStrokes(lie: Lie, metres: number): number {
  if (lie === 'holed') return 0;
  return expectedFromTable(lie, lie === 'green' ? metres * FT_PER_M : metres * YD_PER_M);
}

export function categorize(shot: Pick<Shot, 'startLie' | 'startDist' | 'shotNo' | 'par'>): SgCategory {
  if (shot.startLie === 'green') return 'putting';
  if (shot.startLie === 'fringe') return 'short';
  if (shot.startLie === 'tee' && shot.par >= 4) return 'tee';
  if (shot.startDist <= 30 * M_PER_YD) return 'short';
  return 'approach';
}

export interface ShotSg {
  shot: Shot;
  category: SgCategory;
  sg: number;
}

export function shotStrokesGained(shot: Shot): ShotSg {
  const before = expectedStrokes(shot.startLie, shot.startDist);
  const after = expectedStrokes(shot.endLie, shot.endDist);
  const sg = before - after - 1 - shot.penalty;
  return { shot, category: categorize(shot), sg };
}

export type SgTotals = Record<SgCategory, number> & { total: number };

export function emptyTotals(): SgTotals {
  return { tee: 0, approach: 0, short: 0, putting: 0, total: 0 };
}

export function roundStrokesGained(shots: Shot[]): { totals: SgTotals; perShot: ShotSg[] } {
  const perShot = shots.map(shotStrokesGained);
  const totals = emptyTotals();
  for (const s of perShot) {
    totals[s.category] += s.sg;
    totals.total += s.sg;
  }
  return { totals, perShot };
}

/** Strokes in a round = shots + penalties */
export function roundScore(shots: Shot[]): number {
  return shots.length + shots.reduce((a, s) => a + s.penalty, 0);
}

export interface ApproachBand extends BandEdges {
  shots: number;
  avgSg: number;
}

/** Band edges in metres. Imperial players get the familiar 30/75/125/175 yard bands. */
const BAND_EDGES_M: Record<UnitSystem, number[]> = {
  metric: [25, 70, 115, 160],
  imperial: [30, 75, 125, 175].map((y) => y * M_PER_YD),
};

/** Approach performance by starting distance, to find the real weak spot. */
export function approachBands(shots: Shot[], system: UnitSystem = 'metric'): ApproachBand[] {
  const e = BAND_EDGES_M[system];
  const bands: BandEdges[] = [
    { loM: e[0], hiM: e[1] }, { loM: e[1], hiM: e[2] }, { loM: e[2], hiM: e[3] }, { loM: e[3], hiM: null },
  ];
  const approach = shots.map(shotStrokesGained).filter((s) => s.category === 'approach');
  return bands
    .map((b) => {
      const inBand = approach.filter((s) => s.shot.startDist > b.loM && (b.hiM === null || s.shot.startDist <= b.hiM));
      const avgSg = inBand.length ? inBand.reduce((a, s) => a + s.sg, 0) / inBand.length : 0;
      return { ...b, shots: inBand.length, avgSg };
    })
    .filter((b) => b.shots > 0);
}

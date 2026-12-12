import { M_PER_YD } from './units';
import type { Round, Shot } from './types';

/**
 * Tiger 5: five round-killing mistakes, counted from the shot-by-shot data.
 *
 * IMPORTANT: ESTIMATES. The handicap link below is a draft built from published
 * per-handicap averages (Shot Scope, Arccos, MyGolfSpy), three of five categories
 * derived rather than measured. Every number the user sees from this file is an
 * estimate, and the constants are meant to be tuned as real rounds come in.
 */

export type Tiger5Category = 'threePutt' | 'par5Bogey' | 'double' | 'wedgeBogey' | 'easyUpDown';

export const TIGER5_CATEGORIES: Tiger5Category[] = ['threePutt', 'par5Bogey', 'double', 'wedgeBogey', 'easyUpDown'];

/** All tunable numbers in one place. Change these, not the logic below. */
export const TIGER5_CONFIG = {
  /** "Wedge in hand": a regulation approach from this distance or closer (gap wedge for an average amateur, 100 m). */
  wedgeMaxM: 100,
  /** Shots from this close are around-the-green play, not a wedge approach (30 yd, same edge as strokes gained). */
  wedgeMinM: 30 * M_PER_YD,
  /** "Easy" up-and-down: a chip from this distance to the hole or closer (10 m)... */
  easyMaxM: 10,
  /** ...and only from these lies. Sand, recovery and penalty lies are never "easy". */
  easyLies: ['fairway', 'firstcut', 'fringe', 'rough'] as Shot['startLie'][],
  /** Simple formula: typical fails per 18 = intercept + slope x handicap. Inverse: hcp = (fails - intercept) / slope. */
  intercept: 3.0,
  slope: 1 / 1.35,
  /** The "beat it" target sits this many fails under the typical number for the handicap. */
  beatMargin: 1,
  /** Handicap estimates are clamped to this range. */
  minHcp: 0,
  maxHcp: 36,
  /** The weighted estimate is used once this many rounds are logged; fewer use the simple formula. */
  weightedMinRounds: 5,
  /** Weights for the weighted estimate (sum to 1). Measured categories weigh most. */
  weights: { double: 0.35, threePutt: 0.2, par5Bogey: 0.15, wedgeBogey: 0.15, easyUpDown: 0.15 } as Record<Tiger5Category, number>,
  /** Estimated fails per 18 holes by handicap, per category (research table, Dec 2026). */
  table: {
    hcp: [0, 5, 10, 15, 20, 25],
    threePutt: [0.5, 1.1, 1.3, 1.9, 2.2, 2.4],
    double: [0.3, 1.4, 2.9, 4.7, 6.7, 9.2],
    par5Bogey: [0.6, 1.4, 2.0, 2.4, 2.8, 3.4],
    wedgeBogey: [0.6, 1.1, 1.5, 2.0, 2.4, 2.8],
    easyUpDown: [1.1, 1.8, 2.5, 3.1, 3.5, 3.9],
  } as { hcp: number[] } & Record<Tiger5Category, number[]>,
};

export type Tiger5Counts = Record<Tiger5Category, number> & { total: number };

export interface Tiger5Round {
  round: Round;
  /** Holes that were holed out; only these are counted. */
  holes: number;
  counts: Tiger5Counts;
}

export const emptyCounts = (): Tiger5Counts => ({ threePutt: 0, par5Bogey: 0, double: 0, wedgeBogey: 0, easyUpDown: 0, total: 0 });

/** Which Tiger 5 mistakes one hole contains. Shots must be in order; returns null if the hole was not holed out. */
export function holeTiger5(shots: Shot[], cfg = TIGER5_CONFIG): Tiger5Category[] | null {
  if (!shots.length || !shots.some((s) => s.endLie === 'holed')) return null;
  const par = shots[0].par;
  const score = shots.length + shots.reduce((a, s) => a + s.penalty, 0);
  const fails: Tiger5Category[] = [];

  if (shots.filter((s) => s.startLie === 'green').length >= 3) fails.push('threePutt');
  if (par === 5 && score >= par + 1) fails.push('par5Bogey');
  if (score >= par + 2) fails.push('double');

  // A regulation approach (the shot that could find the green in regulation, or earlier) with a wedge-length shot.
  const wedge = shots.some(
    (s) =>
      s.shotNo <= par - 2 &&
      s.startLie !== 'green' && s.startLie !== 'recovery' && s.startLie !== 'penalty' &&
      s.startDist > cfg.wedgeMinM && s.startDist <= cfg.wedgeMaxM,
  );
  if (wedge && score >= par + 1) fails.push('wedgeBogey');

  // First chance from close range off the green: more than two strokes (penalties included) from there is a miss.
  const idx = shots.findIndex((s) => cfg.easyLies.includes(s.startLie) && s.startDist > 0 && s.startDist <= cfg.easyMaxM);
  if (idx >= 0) {
    const rest = shots.slice(idx);
    const strokes = rest.length + rest.reduce((a, s) => a + s.penalty, 0);
    if (strokes > 2) fails.push('easyUpDown');
  }
  return fails;
}

/** Tiger 5 counts for one round. A mistake counts in every category it hits (a 3-putt double counts twice). */
export function roundTiger5(round: Round, shots: Shot[], cfg = TIGER5_CONFIG): Tiger5Round {
  const byHole = new Map<number, Shot[]>();
  for (const s of shots) byHole.set(s.hole, [...(byHole.get(s.hole) ?? []), s]);
  const counts = emptyCounts();
  let holes = 0;
  for (const hs of byHole.values()) {
    const fails = holeTiger5([...hs].sort((a, b) => a.shotNo - b.shotNo), cfg);
    if (!fails) continue;
    holes++;
    for (const f of fails) counts[f]++;
    counts.total += fails.length;
  }
  return { round, holes, counts };
}

/** Typical fails per 18 holes for a handicap (simple formula). */
export const typicalFails = (hcp: number, cfg = TIGER5_CONFIG) => cfg.intercept + cfg.slope * hcp;

/** Fails per 18 to aim for: one better than typical, never below zero. */
export const beatTarget = (hcp: number, cfg = TIGER5_CONFIG) => Math.max(0, typicalFails(hcp, cfg) - cfg.beatMargin);

const clampHcp = (h: number, cfg = TIGER5_CONFIG) => Math.min(cfg.maxHcp, Math.max(cfg.minHcp, h));

/** Typical fails per 18 for one category at a handicap, read from the research table. */
export function typicalCategory(cat: Tiger5Category, hcp: number, cfg = TIGER5_CONFIG): number {
  return interp(cfg.table.hcp, cfg.table[cat], hcp);
}

/** Linear interpolation, extending the end segments beyond the table. */
function interp(xs: number[], ys: number[], x: number): number {
  let i = 1;
  while (i < xs.length - 1 && x > xs[i]) i++;
  const [x0, x1, y0, y1] = [xs[i - 1], xs[i], ys[i - 1], ys[i]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

export interface Tiger5Summary {
  rounds: Tiger5Round[];
  /** Average fails per 18 holes, overall and per category. */
  avgPer18: Tiger5Counts;
  holes: number;
  estimatedHcp: number;
  method: 'simple' | 'weighted';
}

/** Rolling summary over rounds. Fails are scaled to 18 holes so 9-hole and partial rounds compare fairly. */
export function summarizeTiger5(data: { round: Round; shots: Shot[] }[], cfg = TIGER5_CONFIG): Tiger5Summary | null {
  const rounds = data.map((d) => roundTiger5(d.round, d.shots, cfg)).filter((r) => r.holes > 0);
  const holes = rounds.reduce((a, r) => a + r.holes, 0);
  if (!holes) return null;
  const avgPer18 = emptyCounts();
  for (const k of [...TIGER5_CATEGORIES, 'total'] as const) {
    avgPer18[k] = (rounds.reduce((a, r) => a + r.counts[k], 0) * 18) / holes;
  }
  const method = rounds.length >= cfg.weightedMinRounds ? 'weighted' : 'simple';
  const estimatedHcp =
    method === 'simple'
      ? clampHcp((avgPer18.total - cfg.intercept) / cfg.slope, cfg)
      : clampHcp(TIGER5_CATEGORIES.reduce((a, c) => a + cfg.weights[c] * clampHcp(interp(cfg.table[c], cfg.table.hcp, avgPer18[c]), cfg), 0), cfg);
  return { rounds, avgPer18, holes, estimatedHcp, method };
}

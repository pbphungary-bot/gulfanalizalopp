import { roundStrokesGained } from './strokesGained';
import type { SgCategory, Shot } from './types';

export const WINDOWS = [5, 10, 20] as const;
export type Window = (typeof WINDOWS)[number];
const CATS: SgCategory[] = ['tee', 'approach', 'short', 'putting'];

export interface CategoryTrend {
  cat: SgCategory;
  /** Average strokes gained per round over the window (placeholder baseline) */
  avg: number;
  /** Newest half minus older half. Positive means improving. null when there are too few rounds. */
  change: number | null;
}

export interface WeaknessBoard {
  /** Rounds with shots that were used */
  rounds: number;
  /** Worst first */
  ranked: CategoryTrend[];
}

/** Needed on each side before a trend is shown, so two lucky rounds do not look like a pattern. */
const MIN_PER_HALF = 2;

/** `rounds` newest first. Only rounds with recorded shots count. Pure. */
export function weaknessBoard(rounds: { shots: Shot[] }[], window: Window): WeaknessBoard {
  const used = rounds.filter((r) => r.shots.length > 0).slice(0, window);
  if (!used.length) return { rounds: 0, ranked: [] };
  const per = used.map((r) => roundStrokesGained(r.shots).totals);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const half = Math.floor(used.length / 2);
  const canTrend = half >= MIN_PER_HALF;
  const ranked = CATS.map((cat) => {
    const vals = per.map((p) => p[cat]);
    return {
      cat,
      avg: mean(vals),
      change: canTrend ? mean(vals.slice(0, half)) - mean(vals.slice(half)) : null,
    };
  }).sort((a, b) => a.avg - b.avg);
  return { rounds: used.length, ranked };
}

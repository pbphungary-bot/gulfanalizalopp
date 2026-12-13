import { summarizeGir, summarizeGreens, summarizeTee } from './greens';
import type { Shot } from './types';

export interface RoundBoard {
  /** Holes with a score */
  thru: number;
  strokes: number;
  /** Strokes minus par over the scored holes; null unless every scored hole has a known par */
  toPar: number | null;
  /** Recorded numbers so far; null when nothing was recorded (never read as zero) */
  fairways: { hit: number; of: number } | null;
  gir: { hit: number; of: number } | null;
  puttsPerHole: number | null;
}

/** The leaderboard-style numbers for a round in progress: today, thru, total, and what was recorded. */
export function roundBoard(scores: Record<number, number>, parOf: (hole: number) => number | null, shots: Shot[], totalHoles: number): RoundBoard {
  const holes = Object.keys(scores).map(Number).filter((h) => h >= 1 && h <= totalHoles);
  const strokes = holes.reduce((a, h) => a + scores[h], 0);
  const pars = holes.map(parOf);
  const toPar = holes.length > 0 && pars.every((p) => p !== null && p > 0)
    ? strokes - (pars as number[]).reduce((a, b) => a + b, 0)
    : null;
  const tee = summarizeTee(shots);
  const gir = summarizeGir(shots);
  const g = summarizeGreens(shots);
  return {
    thru: holes.length,
    strokes,
    toPar,
    fairways: tee.attempts > 0 ? { hit: tee.fairways, of: tee.attempts } : null,
    gir: gir.holes > 0 ? { hit: gir.hit, of: gir.holes } : null,
    puttsPerHole: g.puttsPerHole,
  };
}

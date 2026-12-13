import type { Msg, Shot } from './types';

export const HOLE_RULES = { minRounds: 2 };

export interface PastRound {
  scores: Record<number, number>;
  shots: Shot[];
}

export interface HoleHistory {
  /** Earlier rounds in which this hole was scored */
  played: number;
  avgToPar: number | null;
  best: number | null;
  /** Language-neutral lines, each from the player's own recorded numbers; empty when nothing is supported */
  notes: Msg[];
}

/**
 * What the player's earlier rounds on this course say about one hole. Patterns need at least
 * HOLE_RULES.minRounds supporting rounds; a single round is an anecdote, so none is shown.
 */
export function holeHistory(past: PastRound[], hole: number, par: number | null): HoleHistory {
  const played = past.filter((r) => r.scores[hole] !== undefined);
  const scores = played.map((r) => r.scores[hole]);
  const n = scores.length;
  const notes: Msg[] = [];
  const min = HOLE_RULES.minRounds;

  if (par && n >= min) {
    const over = scores.filter((s) => s > par).length;
    if (over >= min) notes.push({ k: 'hole.overPar', p: { a: over, b: n } });
  }
  // Tee shot misses with a recorded side
  const sides = { left: 0, right: 0, short: 0, long: 0 };
  let teeMisses = 0;
  for (const r of played) {
    for (const s of r.shots.filter((x) => x.hole === hole && x.startLie === 'tee' && x.missDir)) {
      sides[s.missDir as keyof typeof sides]++;
      teeMisses++;
    }
  }
  const top = (Object.keys(sides) as (keyof typeof sides)[]).sort((a, b) => sides[b] - sides[a])[0];
  if (teeMisses >= min && sides[top] >= min) notes.push({ k: 'hole.teeSide', p: { a: sides[top], b: teeMisses, side: { k: `miss.${top}` } } });
  // Three-putts
  let three = 0;
  for (const r of played) {
    const putts = r.shots.filter((x) => x.hole === hole && x.startLie === 'green').length;
    if (putts >= 3) three++;
  }
  if (three >= min) notes.push({ k: 'hole.threePutt', p: { a: three, b: n } });

  return {
    played: n,
    avgToPar: par && n > 0 ? scores.reduce((a, b) => a + b, 0) / n - par : null,
    best: n > 0 ? Math.min(...scores) : null,
    notes,
  };
}

import { summarizeGir, summarizeGreens, summarizeTee } from './greens';
import type { DrillLog, Round, SgCategory, Shot } from './types';

export const MIN_ROUNDS_EACH_SIDE = 3;

export interface DrillEffect {
  category: SgCategory;
  /** Round-level number before and after the first logged drill; for putting, putts per hole, otherwise a share 0..1 */
  before: number | null;
  after: number | null;
  roundsBefore: number;
  roundsAfter: number;
  /** false when there are too few rounds on either side to compare */
  enough: boolean;
  /** Higher is better for every metric except putts per hole */
  lowerIsBetter: boolean;
}

function metric(cat: SgCategory, shots: Shot[]): number | null {
  if (cat === 'tee') { const t = summarizeTee(shots); return t.attempts ? t.fairways / t.attempts : null; }
  if (cat === 'approach') { const g = summarizeGir(shots); return g.holes ? g.hit / g.holes : null; }
  if (cat === 'putting') return summarizeGreens(shots).puttsPerHole;
  const k = summarizeGreens(shots).byKind;
  const n = k.reduce((a, x) => a + x.shots, 0);
  return n ? k.reduce((a, x) => a + x.onGreen, 0) / n : null;
}

/**
 * For each area with at least one logged drill: rounds played before the first drill against rounds since.
 * It shows what happened, not what caused it. Pure.
 */
export function drillEffects(rounds: { round: Round; shots: Shot[] }[], logs: DrillLog[]): DrillEffect[] {
  const out: DrillEffect[] = [];
  for (const cat of ['tee', 'approach', 'short', 'putting'] as SgCategory[]) {
    const own = logs.filter((l) => l.category === cat);
    if (!own.length) continue;
    const first = own.map((l) => l.loggedAt).sort()[0];
    const usable = rounds.filter((r) => r.shots.length > 0);
    // a round played on the day of the first drill is left out: it is neither before nor after
    const day = first.slice(0, 10);
    const before = usable.filter((r) => r.round.playedAt.slice(0, 10) < day);
    const after = usable.filter((r) => r.round.playedAt.slice(0, 10) > day);
    const nb = before.filter((r) => metric(cat, r.shots) !== null);
    const na = after.filter((r) => metric(cat, r.shots) !== null);
    const enough = nb.length >= MIN_ROUNDS_EACH_SIDE && na.length >= MIN_ROUNDS_EACH_SIDE;
    out.push({
      category: cat,
      before: enough ? metric(cat, nb.flatMap((r) => r.shots)) : null,
      after: enough ? metric(cat, na.flatMap((r) => r.shots)) : null,
      roundsBefore: nb.length, roundsAfter: na.length, enough, lowerIsBetter: cat === 'putting',
    });
  }
  return out;
}

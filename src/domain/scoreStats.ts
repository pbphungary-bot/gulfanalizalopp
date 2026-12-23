/**
 * Statistics from the hole scores alone (no shots needed), plus net score and Stableford as an ESTIMATE from the player's
 * handicap. Pure. A hole with no score or no known par is left out of the counts, never read as zero.
 */
export interface HoleInfo { par: number; si: number }

export interface ScoreStats {
  holesScored: number;
  gross: number;
  /** Gross minus par over the scored holes; null when any scored hole has no known par. */
  toPar: number | null;
  /** Counts by result against par. */
  counts: { eagleOrBetter: number; birdie: number; par: number; bogey: number; doubleOrWorse: number } | null;
  /** Gross over each nine, only on an 18-hole round with all holes scored. */
  front: number | null;
  back: number | null;
  /** Average strokes on par 3, 4 and 5 holes; null for a par with no scored hole. */
  avgByPar: { 3: number | null; 4: number | null; 5: number | null } | null;
  best: { hole: number; diff: number } | null;
  worst: { hole: number; diff: number } | null;
}

export function scoreStats(scores: Record<number, number>, holes: HoleInfo[] | null, holeCount: number): ScoreStats {
  const entries = Object.entries(scores).map(([h, s]) => [Number(h), s] as const).filter(([h, s]) => h >= 1 && h <= holeCount && s > 0);
  const gross = entries.reduce((a, [, s]) => a + s, 0);
  const parOf = (h: number) => holes?.[h - 1]?.par ?? null;
  const known = entries.every(([h]) => parOf(h) !== null);
  const allScored = entries.length === holeCount;
  const out: ScoreStats = {
    holesScored: entries.length, gross, toPar: null, counts: null,
    front: null, back: null, avgByPar: null, best: null, worst: null,
  };
  if (allScored && holeCount === 18) {
    out.front = entries.filter(([h]) => h <= 9).reduce((a, [, s]) => a + s, 0);
    out.back = entries.filter(([h]) => h > 9).reduce((a, [, s]) => a + s, 0);
  }
  if (!entries.length || !holes || !known) return out;
  const diffs = entries.map(([h, s]) => ({ hole: h, diff: s - (parOf(h) as number), par: parOf(h) as number, s }));
  out.toPar = diffs.reduce((a, d) => a + d.diff, 0);
  out.counts = {
    eagleOrBetter: diffs.filter((d) => d.diff <= -2).length,
    birdie: diffs.filter((d) => d.diff === -1).length,
    par: diffs.filter((d) => d.diff === 0).length,
    bogey: diffs.filter((d) => d.diff === 1).length,
    doubleOrWorse: diffs.filter((d) => d.diff >= 2).length,
  };
  const avg = (p: number) => { const x = diffs.filter((d) => d.par === p); return x.length ? x.reduce((a, d) => a + d.s, 0) / x.length : null; };
  out.avgByPar = { 3: avg(3), 4: avg(4), 5: avg(5) };
  const sorted = diffs.slice().sort((a, b) => a.diff - b.diff || a.hole - b.hole);
  out.best = { hole: sorted[0].hole, diff: sorted[0].diff };
  const w = diffs.slice().sort((a, b) => b.diff - a.diff || a.hole - b.hole)[0];
  out.worst = { hole: w.hole, diff: w.diff };
  return out;
}

/** Handicap strokes received on each hole (index = hole - 1) for a playing handicap of 0 or more; null for a plus handicap. */
export function strokesPerHole(playingHcp: number, holes: HoleInfo[]): number[] | null {
  if (playingHcp < 0) return null;
  const n = holes.length;
  const rank = holes.map((h) => holes.filter((o) => o.si < h.si).length + 1); // 1 = hardest, also on a 9-hole course
  return rank.map((r) => Math.floor(playingHcp / n) + (r <= playingHcp % n ? 1 : 0));
}

export interface NetResult { net: number; stableford: number; playingHcp: number }

/** Net score and Stableford points. Only when every hole has a score. An estimate: the federation's figures are official. */
export function netResult(scores: Record<number, number>, holes: HoleInfo[], playingHcp: number): NetResult | null {
  const recv = strokesPerHole(playingHcp, holes);
  if (!recv) return null;
  let net = 0;
  let pts = 0;
  for (let h = 1; h <= holes.length; h++) {
    const s = scores[h];
    if (!s || s < 1) return null;
    const n = s - recv[h - 1];
    net += n;
    pts += Math.max(0, 2 + holes[h - 1].par - n);
  }
  return { net, stableford: pts, playingHcp };
}

import type { GirStats, GreenStats, TeeStats } from './greens';
import type { ClubReport } from './range';
import type { DrillTag, Msg, Profile, SgCategory } from './types';

/**
 * What the player's own results say, as tags a drill can answer. Every signal carries the reason in plain,
 * translatable form and where it came from. Thresholds are rules of thumb, not validated norms.
 */
export interface Signal {
  tag: DrillTag;
  /** Where in the game it shows up, so the right practice day gets the drill */
  category: SgCategory;
  source: 'rounds' | 'range' | 'self';
  /** 0..1, how clear the evidence is; used to rank signals */
  strength: number;
  reason: Msg;
}

export const SIGNAL_RULES = {
  /** Misses with a recorded side needed before a side is called a pattern */
  minMisses: 5,
  /** Share of recorded misses on one side to call it a pattern */
  sideShare: 0.6,
  minHoles: 6,
  /** Three-putt holes as a share of holes */
  threePuttShare: 0.15,
  /** Make rate for putts inside 2 m below which short putts are called a weakness */
  shortMake: 0.7,
  minPutts: 8,
  /** Degrees. Face-to-path or path beyond this, averaged over at least `minRangeShots` shots of a club, is a signal */
  faceToPathDeg: 3,
  pathDeg: 4,
  minRangeShots: 5,
} as const;

const pct = (x: number) => Math.round(x * 100);

function sideSignals(
  where: SgCategory, sides: { left: number; right: number; short: number; long: number }, kind: 'tee' | 'approach',
): Signal[] {
  const total = sides.left + sides.right + sides.short + sides.long;
  if (total < SIGNAL_RULES.minMisses) return [];
  const out: Signal[] = [];
  const tags: [keyof typeof sides, DrillTag][] = [['left', 'missLeft'], ['right', 'missRight'], ['short', 'missShort'], ['long', 'missLong']];
  for (const [k, tag] of tags) {
    const share = sides[k] / total;
    if (share >= SIGNAL_RULES.sideShare) {
      out.push({
        tag, category: where, source: 'rounds', strength: share,
        reason: { k: kind === 'tee' ? 'sig.teeSide' : 'sig.girSide', p: { pct: pct(share), side: { k: `miss.${k}` }, n: total } },
      });
    }
  }
  return out;
}

export interface SignalInput {
  profile: Profile;
  tee: TeeStats;
  gir: GirStats;
  greens: GreenStats;
  /** Range report per club from all range sessions (optional) */
  range?: ClubReport[];
}

export function findSignals(inp: SignalInput): Signal[] {
  const { profile, tee, gir, greens, range } = inp;
  const out: Signal[] = [];

  out.push(...sideSignals('tee', { left: tee.missLeft, right: tee.missRight, short: tee.missShort, long: tee.missLong }, 'tee'));
  out.push(...sideSignals('approach', gir.missed, 'approach'));

  if (greens.holes >= SIGNAL_RULES.minHoles) {
    const share = greens.threePuttHoles / greens.holes;
    if (share >= SIGNAL_RULES.threePuttShare) {
      out.push({ tag: 'threePutt', category: 'putting', source: 'rounds', strength: Math.min(1, share * 2), reason: { k: 'sig.threePutt', p: { n: greens.threePuttHoles, holes: greens.holes } } });
    }
  }
  // Short putts: putts under 2 m (the first two bands)
  const near = greens.bands.filter((b) => b.hiM !== null && b.hiM <= 2);
  const nearPutts = near.reduce((a, b) => a + b.putts, 0);
  if (nearPutts >= SIGNAL_RULES.minPutts) {
    const made = near.reduce((a, b) => a + b.made, 0) / nearPutts;
    if (made < SIGNAL_RULES.shortMake) {
      out.push({ tag: 'shortPutts', category: 'putting', source: 'rounds', strength: 1 - made, reason: { k: 'sig.shortPutts', p: { pct: pct(made), n: nearPutts } } });
    }
  }

  for (const r of range ?? []) {
    if (r.n < SIGNAL_RULES.minRangeShots) continue;
    const cat: SgCategory = r.club === 'Driver' ? 'tee' : 'approach';
    if (r.faceToPath !== null && Math.abs(r.faceToPath) >= SIGNAL_RULES.faceToPathDeg) {
      const open = r.faceToPath > 0;
      out.push({
        tag: open ? 'openFace' : 'closedFace', category: cat, source: 'range', strength: Math.min(1, Math.abs(r.faceToPath) / 8),
        reason: { k: 'sig.faceToPath', p: { club: r.club, deg: { n: Math.abs(r.faceToPath), d: 1 }, dir: { k: open ? 'sig.open' : 'sig.closed' }, n: r.n } },
      });
    }
    if (r.path !== null && r.path <= -SIGNAL_RULES.pathDeg) {
      out.push({
        tag: 'outToIn', category: cat, source: 'range', strength: Math.min(1, Math.abs(r.path) / 8),
        reason: { k: 'sig.outToIn', p: { club: r.club, deg: { n: Math.abs(r.path), d: 1 }, n: r.n } },
      });
    }
  }

  for (const f of profile.faults ?? []) {
    out.push({ tag: f, category: 'approach', source: 'self', strength: 0.5, reason: { k: 'sig.self', p: { fault: { k: `fault.${f}` } } } });
  }
  return out.sort((a, b) => b.strength - a.strength);
}

/**
 * Pick drills for a practice day in `category`. Drills whose tags match a signal come first, ranked by the
 * total strength of what they answer; the rest keep the usual rotation. Returns each pick with its reason.
 */
export function rankDrills<D extends { id: string; category: SgCategory; tags: DrillTag[] }>(
  pool: D[], category: SgCategory, signals: Signal[],
): { drill: D; why: Msg | null }[] {
  const scored = pool.map((drill, i) => {
    let best: Signal | null = null;
    let score = 0;
    for (const s of signals) {
      // A signal belongs to a category, but a fault named by the player can be worked on in any category it has a drill for
      if (!drill.tags.includes(s.tag)) continue;
      if (s.source !== 'self' && s.category !== category) continue;
      score += s.strength;
      if (!best || s.strength > best.strength) best = s;
    }
    return { drill, score, why: best ? best.reason : null, i };
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map(({ drill, why }) => ({ drill, why }));
}

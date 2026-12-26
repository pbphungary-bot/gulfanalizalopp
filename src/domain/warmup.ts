/**
 * Pre-round warm-up plans of 15, 30 or 45 minutes. Pure logic (no React): the player picks the length and which parts to
 * keep; the minutes are shared out between the kept parts. A little extra time goes to one part only when the player's own
 * data (or, with no analysed rounds, the area they named themselves) supports it. A general routine, not a coach's plan.
 */
import type { Diagnosis } from './coach';
import type { Msg, Profile, SgCategory } from './types';

export const WARMUP_LENGTHS = [15, 30, 45] as const;
export type WarmupLength = (typeof WARMUP_LENGTHS)[number];

/** In the order they are done: body, putting, short game, irons, woods, then the first tee. */
export const WARMUP_PARTS = ['mobility', 'putting', 'short', 'irons', 'driver', 'tee'] as const;
export type WarmupPart = (typeof WARMUP_PARTS)[number];

/** Where a part is done, so the player can see what a course without a range can still offer. */
export const PART_PLACE: Record<WarmupPart, 'any' | 'range' | 'putting' | 'short'> = {
  mobility: 'any', putting: 'putting', short: 'short', irons: 'range', driver: 'range', tee: 'any',
};

/** Shares of the time before any adjustment. A rule of thumb, not a validated split. */
const SHARE: Record<WarmupPart, number> = { mobility: 20, putting: 25, short: 15, irons: 15, driver: 10, tee: 15 };
const FOCUS_BOOST = 10;
const FOCUS_PART: Record<SgCategory, WarmupPart> = { tee: 'driver', approach: 'irons', short: 'short', putting: 'putting' };

export interface WarmupStep { part: WarmupPart; minutes: number }
export interface Warmup {
  length: WarmupLength;
  steps: WarmupStep[];
  /** The part given a little extra time, with the reason; both null when nothing in the player's data supports one. */
  focus: WarmupPart | null;
  why: Msg | null;
}

/** Whole minutes that add up to `total`: shares by largest remainder, every kept part at least 1 minute. */
export function shareMinutes(weights: number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i).forEach(({ i }) => { if (left-- > 0) out[i]++; });
  for (let i = 0; i < out.length; i++) {
    if (out[i] === 0 && total >= out.length) {
      const big = out.indexOf(Math.max(...out));
      out[big]--; out[i]++;
    }
  }
  return out;
}

export function buildWarmup(length: WarmupLength, opts: { skip?: WarmupPart[]; profile?: Profile | null; diag?: Diagnosis | null } = {}): Warmup {
  const skip = new Set(opts.skip ?? []);
  let kept = WARMUP_PARTS.filter((p) => !skip.has(p));
  if (kept.length === 0) kept = [...WARMUP_PARTS]; // never an empty plan

  // One part gets a little extra time, only when the player's own data supports it.
  let focus: WarmupPart | null = null;
  let why: Msg | null = null;
  const d = opts.diag;
  if (d && d.hasEnoughData && d.weakest) {
    focus = FOCUS_PART[d.weakest];
    why = { k: 'warmup.why.data', p: { cat: { k: `sg.${d.weakest}` }, n: d.roundsAnalyzed } };
  } else if ((!d || d.roundsAnalyzed === 0) && opts.profile?.weaknesses?.length) {
    const c = opts.profile.weaknesses[0];
    focus = FOCUS_PART[c];
    why = { k: 'warmup.why.self', p: { cat: { k: `sg.${c}` } } };
  }
  if (focus && !kept.includes(focus)) { focus = null; why = null; }

  const mins = shareMinutes(kept.map((p) => SHARE[p] + (p === focus ? FOCUS_BOOST : 0)), length);
  return { length, steps: kept.map((part, i) => ({ part, minutes: mins[i] })), focus, why };
}

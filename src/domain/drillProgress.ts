import { DRILL_BY_ID } from './drills';
import { summarizeGir, summarizeGreens, summarizeTee } from './greens';
import type { DrillLog, Round, Shot, ShotType } from './types';

/**
 * Progress from the player's own drill results and rounds. Pure. It shows what changed, never what caused it.
 * Every threshold here is a rule of thumb, not a validated standard.
 */
export const PROGRESS_RULES = {
  /** Sessions in the "recent" window and in the window before it. */
  window: 3,
  /** A window needs at least this many attempts (drills) before a direction is shown. */
  minAttempts: 5,
  /** A change smaller than this many percentage points counts as "about the same". */
  flatPts: 5,
  /** A round-based share changes by less than this many points: flat. Putts per hole: this many putts. */
  flatRoundPts: 5,
  flatPutts: 0.1,
  /** Target steps and limits, percent. */
  targetStep: 5, targetMin: 10, targetMax: 95, raiseStep: 10,
} as const;

/** up = heading the right way, down = heading the wrong way (for putts per hole, fewer putts is up). */
export type Arrow = 'up' | 'down' | 'flat';

/**
 * Suggested targets, percent of attempts that meet the drill's success rule. Rules of thumb made to feel reachable for an
 * amateur, not official standards. For context only: club-golfer on-course data (Arccos, Shot Scope via Golf Monthly) shows
 * about 85-93% holed inside two feet and 25-54% up-and-downs from inside 50 yards, from the highest handicaps to scratch.
 * Drill conditions (no pressure, repeated balls) differ from play, so these are not copies of those numbers.
 */
export const DEFAULT_TARGET: Record<ShotType, number> = {
  putting: 70, chipping: 50, pitching: 50, sand: 40, irons: 50, woods: 50, driver: 50,
};

/** The fundamentals drill to return to for each shot type (a suggestion until a coach confirms them). */
export const BASICS_DRILL: Record<ShotType, string> = {
  putting: 'putt-gate-3ft', chipping: 'chip-landing-ladder', pitching: 'short-landing-spot', sand: 'sand-line-in-sand',
  irons: 'app-strike-spot', woods: 'wood-fairway-sweep', driver: 'tee-face-alignment',
};

export const shotOfDrill = (drillId: string): ShotType | null => DRILL_BY_ID[drillId]?.shot ?? null;
export const targetFor = (shot: ShotType, saved?: number | null) => saved ?? DEFAULT_TARGET[shot];

export interface Session { attempts: number; successes: number }
export const rateOf = (s: Session) => (s.attempts > 0 ? s.successes / s.attempts : null);

/** Logs for one filter, oldest first (a log is one session). */
export function sessions(logs: DrillLog[], keep: (l: DrillLog) => boolean): Session[] {
  return logs
    .filter(keep)
    .slice()
    .sort((a, b) => (a.loggedAt === b.loggedAt ? a.id - b.id : a.loggedAt < b.loggedAt ? -1 : 1))
    .map((l) => ({ attempts: l.attempts, successes: l.successes }));
}

const pool = (xs: Session[]) => {
  const attempts = xs.reduce((a, s) => a + s.attempts, 0);
  return { attempts, pct: attempts ? (xs.reduce((a, s) => a + s.successes, 0) / attempts) * 100 : null };
};

export interface Trend {
  sessions: number;
  /** Success rate of the most recent sessions, 0-100, or null when nothing is logged. */
  pct: number | null;
  /** Success rate of each of the last six sessions, oldest first (0-100). */
  series: number[];
  /** Percentage points against the window before; null when there is no earlier window to compare. */
  delta: number | null;
  arrow: Arrow | null;
}

/** Recent sessions against the sessions just before them, weighted by attempts. */
export function trendOf(all: Session[]): Trend {
  const w = PROGRESS_RULES.window;
  const recent = all.slice(-w);
  const before = all.slice(-2 * w, -w);
  const r = pool(recent);
  const b = pool(before);
  const series = all.slice(-6).map((s) => Math.round((rateOf(s) ?? 0) * 100));
  const ok = r.pct !== null && b.pct !== null && r.attempts >= PROGRESS_RULES.minAttempts && b.attempts >= PROGRESS_RULES.minAttempts;
  const delta = ok ? (r.pct as number) - (b.pct as number) : null;
  const arrow: Arrow | null = delta === null ? null : delta >= PROGRESS_RULES.flatPts ? 'up' : delta <= -PROGRESS_RULES.flatPts ? 'down' : 'flat';
  return { sessions: all.length, pct: r.pct === null ? null : Math.round(r.pct), series, delta: delta === null ? null : Math.round(delta), arrow };
}

export type Level = 'none' | 'keep' | 'levelUp' | 'basics';

/**
 * 'levelUp': the last two sessions both met the target. 'basics': results are heading down and are below the target.
 * Otherwise 'keep'. 'none' when nothing is logged.
 */
export function levelOf(all: Session[], target: number, trend: Trend): Level {
  if (!all.length) return 'none';
  const last2 = all.slice(-2);
  const met = last2.length === 2 && last2.every((s) => s.attempts >= PROGRESS_RULES.minAttempts && (rateOf(s) ?? 0) * 100 >= target);
  if (met) return 'levelUp';
  if (trend.arrow === 'down' && trend.pct !== null && trend.pct < target) return 'basics';
  return 'keep';
}

export const raisedTarget = (target: number) => Math.min(PROGRESS_RULES.targetMax, target + PROGRESS_RULES.raiseStep);

/** One area (a shot type) from drill logs. Logs of drills no longer in the library are ignored. */
export function drillAreaTrend(logs: DrillLog[], shot: ShotType): Trend {
  return trendOf(sessions(logs, (l) => shotOfDrill(l.drillId) === shot));
}
export const drillTrend = (logs: DrillLog[], drillId: string): Trend => trendOf(sessions(logs, (l) => l.drillId === drillId));

// ---- rounds ----

/** Per-round number for a shot type, or null when the round has nothing recorded for it. Share 0-1; putting is putts per hole. */
export function roundMetric(shot: ShotType, shots: Shot[]): number | null {
  if (!shots.length) return null;
  if (shot === 'putting') return summarizeGreens(shots).puttsPerHole;
  if (shot === 'driver') { const t = summarizeTee(shots); return t.attempts ? t.fairways / t.attempts : null; }
  if (shot === 'irons') { const g = summarizeGir(shots); return g.holes ? g.hit / g.holes : null; }
  const kinds = summarizeGreens(shots).byKind.filter((k) => (shot === 'chipping' ? k.kind === 'chip' || k.kind === 'bumprun' : shot === 'pitching' ? k.kind === 'pitch' || k.kind === 'flop' : false));
  const n = kinds.reduce((a, k) => a + k.shots, 0);
  return n ? kinds.reduce((a, k) => a + k.onGreen, 0) / n : null;
}
/** Sand and woods have no round number: bunker and fairway-wood shots are not told apart in the shot data. */
export const HAS_ROUND_METRIC: Record<ShotType, boolean> = { putting: true, driver: true, irons: true, chipping: true, pitching: true, sand: false, woods: false };

export interface RoundTrend {
  rounds: number;
  /** Recent rounds' value: putts per hole for putting, otherwise percent. */
  value: number | null;
  arrow: Arrow | null;
  /** Change in the same unit (putts, or percentage points). */
  delta: number | null;
}

/** `rounds` is newest first. Recent three rounds against the three before; each side needs at least one round with data. */
export function roundTrend(shot: ShotType, rounds: { round: Round; shots: Shot[] }[]): RoundTrend {
  const w = PROGRESS_RULES.window;
  const vals = rounds.map((r) => roundMetric(shot, r.shots)).filter((v): v is number => v !== null); // newest first
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const recent = mean(vals.slice(0, w));
  const before = mean(vals.slice(w, 2 * w));
  const scale = shot === 'putting' ? 1 : 100;
  const value = recent === null ? null : recent * scale;
  if (recent === null || before === null) return { rounds: vals.length, value, arrow: null, delta: null };
  const d = (recent - before) * scale;
  const flat = shot === 'putting' ? PROGRESS_RULES.flatPutts : PROGRESS_RULES.flatRoundPts;
  const better = shot === 'putting' ? -d : d; // fewer putts is better
  const arrow: Arrow = better >= flat ? 'up' : better <= -flat ? 'down' : 'flat';
  return { rounds: vals.length, value, arrow, delta: d };
}

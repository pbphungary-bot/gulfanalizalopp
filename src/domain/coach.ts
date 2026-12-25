import { DRILLS } from './drills';
import { rankDrills, Signal } from './signals';
import { approachBands, roundStrokesGained, SgTotals } from './strokesGained';
import type { Drill, DrillLog, Fault, Msg, PlannedSession, Profile, SgCategory, Shot, TFn, WeeklyPlan } from './types';
import type { UnitSystem } from './units';

const CATS: SgCategory[] = ['tee', 'approach', 'short', 'putting'];

export interface Diagnosis {
  roundsAnalyzed: number;
  avgPerRound: SgTotals;
  weakest: SgCategory | null;
  messages: Msg[];
  hasEnoughData: boolean;
}

/** Need at least this many holes of shot data before trusting the numbers. */
const MIN_ROUNDS = 2;

export function diagnose(shotsByRound: Shot[][], system: UnitSystem = 'metric'): Diagnosis {
  const rounds = shotsByRound.filter((r) => r.length > 0);
  const sum: SgTotals = { tee: 0, approach: 0, short: 0, putting: 0, total: 0 };
  for (const shots of rounds) {
    const { totals } = roundStrokesGained(shots);
    for (const c of CATS) sum[c] += totals[c];
    sum.total += totals.total;
  }
  const n = Math.max(rounds.length, 1);
  const avg: SgTotals = {
    tee: sum.tee / n, approach: sum.approach / n, short: sum.short / n, putting: sum.putting / n, total: sum.total / n,
  };
  const hasEnoughData = rounds.length >= MIN_ROUNDS;
  const messages: Msg[] = [];
  let weakest: SgCategory | null = null;

  if (rounds.length === 0) {
    messages.push({ k: 'diag.none' });
  } else {
    weakest = CATS.reduce((a, b) => (avg[a] <= avg[b] ? a : b));
    if (!hasEnoughData) messages.push({ k: 'diag.few' });
    messages.push({ k: 'diag.costing', p: { cat: { k: `sg.${weakest}` }, v: { n: avg[weakest], d: 1 } } });
    if (weakest === 'approach') {
      const bands = approachBands(rounds.flat(), system).filter((b) => b.shots >= 3);
      if (bands.length) {
        const worst = bands.reduce((a, b) => (a.avgSg <= b.avgSg ? a : b));
        const lo = { m: worst.loM, unit: false as const };
        messages.push(
          worst.hiM === null
            ? { k: 'diag.weakBandOpen', p: { lo, u: { unit: 'long' }, v: { n: worst.avgSg, d: 2 } } }
            : { k: 'diag.weakBand', p: { lo, hi: { m: worst.hiM, unit: false as const }, u: { unit: 'long' }, v: { n: worst.avgSg, d: 2 } } },
        );
      }
    }
    const best = CATS.reduce((a, b) => (avg[a] >= avg[b] ? a : b));
    if (best !== weakest && avg[best] > 0) {
      messages.push({ k: 'diag.strength', p: { cat: { k: `sg.${best}` } } });
    }
  }
  return { roundsAnalyzed: rounds.length, avgPerRound: avg, weakest, messages, hasEnoughData };
}

/** 0..1 — how well a player is succeeding at drills in a category, from the most recent logs. */
export function mastery(logs: DrillLog[], category: SgCategory): number | null {
  const recent = logs.filter((l) => l.category === category).slice(0, 6);
  const attempts = recent.reduce((a, l) => a + l.attempts, 0);
  if (attempts < 10) return null; // not enough evidence
  return recent.reduce((a, l) => a + l.successes, 0) / attempts;
}

/**
 * Practice time split. Starts from where strokes are being lost, then eases off a
 * category when drill results show it is already going well (the "adapt" step).
 */
export function allocate(diag: Diagnosis, logs: DrillLog[], selfWeak: SgCategory[] = []): Record<SgCategory, number> {
  const weights: Record<SgCategory, number> = { tee: 1, approach: 1, short: 1, putting: 1 };
  if (diag.roundsAnalyzed === 0) {
    // No rounds yet: the player's own pick is all there is. Once rounds exist, the data decides.
    for (const c of selfWeak) weights[c] += 0.5;
  } else {
    for (const c of CATS) {
      const loss = Math.max(0, -diag.avgPerRound[c]);
      weights[c] = 0.5 + loss; // floor so nothing is ignored
    }
  }
  for (const c of CATS) {
    const m = mastery(logs, c);
    if (m !== null && m >= 0.7) weights[c] *= 0.6;
  }
  const total = CATS.reduce((a, c) => a + weights[c], 0);
  const out = { tee: 0, approach: 0, short: 0, putting: 0 };
  let used = 0;
  for (const c of CATS) {
    out[c] = Math.round((weights[c] / total) * 100);
    used += out[c];
  }
  // fix rounding drift on the largest bucket
  const biggest = CATS.reduce((a, b) => (out[a] >= out[b] ? a : b));
  out[biggest] += 100 - used;
  return out;
}

function availableDrills(profile: Profile, category: SgCategory): Drill[] {
  const ok = (d: Drill) =>
    d.needs === 'none' ||
    (d.needs === 'range' && profile.hasRange) ||
    (d.needs === 'putting' && profile.hasPuttingGreen) ||
    (d.needs === 'short' && profile.hasShortGameArea);
  return DRILLS.filter((d) => d.category === category && ok(d));
}

/**
 * Drills that answer something the player's data shows come first, each with its reason; the rest rotate
 * week to week as before.
 */
function pickDrillsBySignal(pool: Drill[], category: SgCategory, minutes: number, seed: number, signals: Signal[]) {
  const rotated = pool.map((_, k) => pool[(k + seed) % pool.length]);
  const ranked = rankDrills(rotated, category, signals);
  const ids: string[] = [];
  const why: Record<string, Msg> = {};
  let left = minutes;
  for (const { drill, why: w } of ranked) {
    if (left <= 0) break;
    ids.push(drill.id);
    if (w) why[drill.id] = w;
    left -= drill.minutes;
  }
  return { ids, why };
}

/** Rotate drills so consecutive weeks differ. */
function pickDrills(pool: Drill[], minutes: number, seed: number): string[] {
  if (!pool.length) return [];
  const picked: string[] = [];
  let left = minutes;
  for (let i = 0; i < pool.length && left > 0; i++) {
    const d = pool[(i + seed) % pool.length];
    if (picked.includes(d.id)) continue;
    picked.push(d.id);
    left -= d.minutes;
  }
  return picked;
}

const GYM_ROTATION: NonNullable<PlannedSession['gymTemplate']>[] = ['strength', 'power', 'mobility'];

/** The player's wished-for gym focus first (in the order they are listed), then the rest. */
export const FAULT_GYM: Partial<Record<Fault, NonNullable<PlannedSession['gymTemplate']>>> = {
  earlyExt: 'mobility', slide: 'strength', overSwing: 'mobility', limitedTurn: 'mobility', lowSpeed: 'power', backStrain: 'mobility',
};

/** Which workout type serves each gym wish best. */
export const WISH_GYM: Record<string, NonNullable<PlannedSession['gymTemplate']>> = {
  strength: 'strength', power: 'power', mobility: 'mobility', backCare: 'mobility',
  hipMobility: 'mobility', glutes: 'strength', core: 'strength', shoulders: 'strength', balance: 'mobility',
};

function gymRotation(wishes: readonly string[] | undefined, faults: readonly Fault[] | undefined): typeof GYM_ROTATION {
  const wanted = new Set<string>([...(wishes ?? []).map((w) => WISH_GYM[w] ?? ''), ...(faults ?? []).map((f) => FAULT_GYM[f] ?? '')]);
  const first = GYM_ROTATION.filter((g) => wanted.has(g));
  return first.length ? [...first, ...GYM_ROTATION.filter((g) => !first.includes(g))] : GYM_ROTATION;
}

/** Display title for a planned session, built from what it is so it follows the chosen language. */
export function sessionTitle(s: PlannedSession, t: TFn): string {
  switch (s.kind) {
    case 'round':
      return t('plan.round');
    case 'recovery':
      return t('plan.recovery');
    case 'gym':
      return t(`plan.gym.${s.gymTemplate ?? 'strength'}`);
    case 'practice':
      return t('plan.practice', { cat: t(`sg.${s.category ?? 'approach'}`) });
  }
}

/**
 * Build a weekly plan. `roundDays` (0=Mon … 6=Sun) are the days the player intends to play, one or more
 * (`roundDay` still works for a single day); heavy gym work is kept away from each of them and from the day before.
 */
export function buildWeeklyPlan(
  profile: Profile,
  diag: Diagnosis,
  logs: DrillLog[],
  opts: { roundDay?: number; roundDays?: number[]; seed?: number; signals?: Signal[] } = {},
): WeeklyPlan {
  const roundDays = [...new Set((opts.roundDays ?? [opts.roundDay ?? 5]).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
  if (roundDays.length === 0) roundDays.push(5);
  const daysBefore = new Set(roundDays.map((d) => (d + 6) % 7).filter((d) => !roundDays.includes(d)));
  const seed = opts.seed ?? 0;
  const signals = opts.signals ?? [];
  const selfWeak = profile.weaknesses ?? [];
  const allocation = allocate(diag, logs, selfWeak);
  const order = [...CATS].sort((a, b) => allocation[b] - allocation[a]);

  const rationale: Msg[] = [...diag.messages];
  if (diag.roundsAnalyzed === 0) {
    for (const c of selfWeak) rationale.push({ k: 'plan.selfWeak', p: { cat: { k: `sg.${c}` } } });
  } else if (diag.weakest) {
    for (const c of selfWeak.filter((x) => x !== diag.weakest)) {
      rationale.push({ k: 'plan.selfWeakDiff', p: { named: { k: `sg.${c}` }, cat: { k: `sg.${diag.weakest}` } } });
    }
  }
  for (const f of profile.faults ?? []) {
    const g = FAULT_GYM[f];
    if (g && profile.hasGym) rationale.push({ k: 'plan.faultGym', p: { fault: { k: `fault.${f}` }, tpl: { k: `gym.tpl.${g}.title` } } });
  }
  for (const a of profile.injuries ?? []) rationale.push({ k: 'plan.injury', p: { area: { k: `body.${a}` } } });
  for (const s of signals.filter((x) => x.source !== 'self').slice(0, 3)) rationale.push(s.reason);
  rationale.push({ k: 'plan.split', p: { tee: allocation.tee, approach: allocation.approach, short: allocation.short, putting: allocation.putting } });
  for (const c of CATS) {
    const m = mastery(logs, c);
    if (m !== null && m >= 0.7) {
      rationale.push({ k: 'plan.mastery', p: { cat: { k: `sg.${c}` }, pct: Math.round(m * 100) } });
    }
  }

  const sessions: PlannedSession[] = [];
  const used = new Set<number>(roundDays);
  for (const d of roundDays) sessions.push({ day: d, kind: 'round', minutes: 240 });

  // Choose practice days: spread through the week, never the day before a round if possible.
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !used.has(d));
  const practiceDays: number[] = [];
  const candidates = free.filter((d) => !daysBefore.has(d)).concat(free.filter((d) => daysBefore.has(d)));
  for (const d of candidates) {
    if (practiceDays.length >= Math.max(1, profile.practiceDaysPerWeek)) break;
    practiceDays.push(d);
    used.add(d);
  }
  practiceDays.sort((a, b) => a - b);

  const perSessionMinutes = Math.round(profile.practiceMinutesPerWeek / Math.max(1, practiceDays.length));
  // Assign categories to days weighted by allocation using largest-remainder style cycling.
  const slots: SgCategory[] = [];
  const totalSlots = practiceDays.length;
  const quota = Object.fromEntries(CATS.map((c) => [c, (allocation[c] / 100) * totalSlots])) as Record<SgCategory, number>;
  const given: Record<SgCategory, number> = { tee: 0, approach: 0, short: 0, putting: 0 };
  while (slots.length < totalSlots) {
    const next = order.reduce((a, b) => (quota[a] - given[a] >= quota[b] - given[b] ? a : b));
    slots.push(next);
    given[next]++;
  }

  practiceDays.forEach((day, i) => {
    const cat = slots[i];
    const pool = availableDrills(profile, cat);
    const { ids: drillIds, why: drillWhy } = pickDrillsBySignal(pool, cat, perSessionMinutes, seed + i, signals);
    sessions.push({
      day,
      kind: 'practice',
      category: cat,
      minutes: perSessionMinutes,
      drillIds,
      drillWhy,
    });
  });

  if (profile.hasGym) {
    const gymCandidates = [0, 1, 2, 3, 4, 5, 6].filter((d) => !roundDays.includes(d) && !daysBefore.has(d));
    let g = 0;
    const rotation = gymRotation(profile.gymWishes, profile.faults);
    for (const d of gymCandidates) {
      if (g >= profile.gymDaysPerWeek) break;
      const template = rotation[(g + seed) % rotation.length];
      // the day before a round is never a gym day (it is filtered out above), so no power or strength work lands there
      sessions.push({
        day: d,
        kind: 'gym',
        gymTemplate: template,
        minutes: 45,
      });
      g++;
    }
  }

  for (const d of [...daysBefore].sort((a, b) => a - b)) {
    if (!sessions.some((x) => x.day === d)) sessions.push({ day: d, kind: 'recovery', minutes: 20 });
  }

  sessions.sort((a, b) => a.day - b.day);
  return {
    createdAt: new Date().toISOString(),
    focus: order[0],
    allocation,
    rationale,
    sessions,
  };
}

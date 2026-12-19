import type { Fault, GymWish, Msg, Profile, TFn } from './types';
import { EQUIPMENT, Equipment, GYM_LIBRARY, GymExercise, GymTemplateKey, Pattern } from './gymLibrary';

export { EQUIPMENT, GYM_BY_ID, GYM_LIBRARY, MUSCLES } from './gymLibrary';
export type { Equipment, GymExercise, GymTemplateKey, Level, LoadKind, Muscle, Pattern } from './gymLibrary';

export const GYM_TEMPLATE_KEYS: GymTemplateKey[] = ['strength', 'power', 'mobility'];

/** One slot per movement pattern keeps each workout balanced. */
const SLOTS: Record<GymTemplateKey, Pattern[]> = {
  strength: ['squat', 'hinge', 'push', 'pull', 'lunge', 'antiRot'],
  power: ['throw', 'jump', 'rotation', 'rotation'],
  mobility: ['tspine', 'hip', 'shoulder', 'ankle', 'core', 'core'],
};

/** The exercises the first gym version had. Kept first when nothing else decides, so logged history carries on. */
const ORIGINAL = new Set([
  'squat', 'rdl', 'hip-thrust', 'split-squat', 'row', 'pallof', 'mb-throw', 'box-jump', 'woodchop', 'landmine',
  'thoracic', 'hip-9090', 'shoulder-car', 'ankle-rocks', 'dead-bug', 'side-plank',
]);

/** The classic barbell lifts the owner asked for. They rank first for a player with gym kit (a sore area or lower level still removes them). */
const CLASSIC = new Set(['squat', 'deadlift', 'bench-press', 'overhead-press', 'barbell-row', 'pull-up']);

export type GymProfile = Pick<Profile, 'faults' | 'gymWishes' | 'injuries' | 'equipment' | 'gymLevel' | 'hasGym' | 'gymDaysPerWeek'>;

/** The kit the player has. Not told: the Gym switch decides (on = full gym, off = bodyweight only). */
export function playerEquipment(p: Partial<GymProfile> | null): Equipment[] {
  if (p?.equipment) return ['none', ...p.equipment];
  return p?.hasGym === false ? ['none'] : [...EQUIPMENT];
}

/** A full gym has bands and dumbbells too. */
export function canDo(e: GymExercise, kit: readonly Equipment[]): boolean {
  return e.equip === 'none' || kit.includes(e.equip) || kit.includes('gym');
}

/** Left out when it loads an area the player marked as sore, or is harder than the level they gave. */
export function fitsProfile(e: GymExercise, p: Partial<GymProfile> | null): boolean {
  if (!canDo(e, playerEquipment(p))) return false;
  if (e.avoid.some((a) => p?.injuries?.includes(a))) return false;
  if (p?.gymLevel && e.level > p.gymLevel) return false;
  return true;
}

/** How well an exercise matches what the player said. Only their own words add points. */
export function gymScore(e: GymExercise, p: Partial<GymProfile> | null): number {
  let s = 0;
  s += 2 * e.goals.filter((g) => p?.gymWishes?.includes(g)).length;
  s += 2 * e.faults.filter((f) => p?.faults?.includes(f)).length;
  if (e.faults.includes('backStrain') && p?.injuries?.includes('back')) s += 2;
  if (e.cat !== 'mobility') s += 0.25 * EQUIPMENT.indexOf(e.equip); // use the loading kit they have
  if (ORIGINAL.has(e.id)) s += 1;
  if (CLASSIC.has(e.id)) s += 1.5;
  s -= p?.gymLevel ? 0.3 * (p.gymLevel - e.level) : 0.5 * (e.level - 1);
  return s;
}

export interface GymPick {
  ex: GymExercise;
  /** Why it was added beyond the normal workout (only for the one-gym-day extra) */
  extra?: Msg;
}

/** A whole gym workout, warm-up included, stays within this many minutes (owner, 2026-12-19: 70 at most). */
export const GYM_MAX_MINUTES = 70;
/** Time for the general warm-up and getting set up, counted into the total. */
export const GYM_WARMUP_MINUTES = 8;

/**
 * Rough time for one exercise: sets x (work + rest) plus a minute to set up. A rule of thumb, not a measurement:
 * 4 seconds a rep, holds and carries by their seconds, both sides when it is per side.
 * Rest: 120 s with weights, 90 s for power, 60 s for bands and bodyweight, 30 s for mobility.
 */
export function exerciseMinutes(e: GymExercise): number {
  const work = (e.unit === 'sec' ? e.repsHigh : e.repsHigh * 4) * (e.perSide ? 2 : 1);
  const rest = e.cat === 'mobility' ? 30 : e.cat === 'power' ? 90 : e.kind === 'weight' ? 120 : 60;
  return Math.ceil((e.sets * (work + rest)) / 60) + 1;
}

/** Estimated length of a workout in whole minutes, warm-up included. */
export function gymSessionMinutes(picks: readonly GymPick[]): number {
  return GYM_WARMUP_MINUTES + picks.reduce((m, p) => m + exerciseMinutes(p.ex), 0);
}

/**
 * Today's exercises for a workout type, chosen from the library by the player's profile:
 * kit, sore areas and level filter; gym wishes and named faults rank. One exercise per movement slot,
 * plus one that targets a named wish or fault. With one gym day a week, a mobility exercise is added.
 * Deterministic, so the same profile always gets the same list and weights can progress week to week.
 */
export function gymSession(template: GymTemplateKey, p: Partial<GymProfile> | null): GymPick[] {
  const ranked = (cat: GymTemplateKey) =>
    GYM_LIBRARY.map((e, i) => ({ e, i, s: gymScore(e, p) }))
      .filter((r) => r.e.cat === cat && fitsProfile(r.e, p))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((r) => r.e);
  const pool = ranked(template);
  const picked: GymExercise[] = [];
  const take = (e: GymExercise | undefined) => { if (e) picked.push(e); return !!e; };
  let missing = 0;
  for (const slot of SLOTS[template]) {
    if (!take(pool.find((e) => e.pattern === slot && !picked.includes(e)))) missing++;
  }
  for (; missing > 0; missing--) take(pool.find((e) => !picked.includes(e)));
  // One more for what the player asked for, if the slots did not already cover it
  const named = (e: GymExercise) => e.goals.some((g) => p?.gymWishes?.includes(g)) || e.faults.some((f) => p?.faults?.includes(f));
  const fresh = (e: GymExercise) => !picked.includes(e) && named(e);
  const before = picked.length;
  take(pool.find((e) => fresh(e) && !picked.some((q) => q.pattern === e.pattern)) ?? pool.find(fresh));
  const named_ = picked.length > before ? picked[picked.length - 1] : null;   // what the player asked for is kept when trimming
  const out: GymPick[] = picked.map((ex) => ({ ex }));
  if (p?.gymDaysPerWeek === 1 && template !== 'mobility') {
    const mob = ranked('mobility')[0];
    if (mob) out.push({ ex: mob, extra: { k: 'gymwhy.oneDay' } });
  }
  // Keep it within the time limit: drop from the end (extras and the lowest-ranked slots first), never below three.
  while (out.length > 3 && gymSessionMinutes(out) > GYM_MAX_MINUTES) {
    let i = out.length - 1;
    while (i > 0 && out[i].ex === named_) i--;
    out.splice(i, 1);
  }
  return out;
}

/** "3 × 6–8", with "each side" where it applies. */
export function prescription(e: GymExercise, t: TFn): string {
  const n = e.repsLow === e.repsHigh ? `${e.repsLow}` : `${e.repsLow}–${e.repsHigh}`;
  const reps = e.unit === 'sec' ? t('gym.secUnit', { n }) : n;
  return `${e.sets} × ${reps}${e.perSide ? ` ${t('gym.eachSide')}` : ''}`;
}

/**
 * Why an exercise is in the plan: only the player's own words (named faults, gym wishes, a sore back).
 * Returns null when nothing the player said ties to it, so no reason is invented.
 */
export function gymWhy(e: GymExercise, profile: Pick<Profile, 'faults' | 'gymWishes' | 'injuries'>): Msg | null {
  if (e.faults.includes('backStrain')) {
    if (profile.gymWishes?.includes('backCare')) return { k: 'gymwhy.backCare' };
    if (profile.injuries?.includes('back')) return { k: 'gymwhy.backSore' };
  }
  const hit: Fault | undefined = e.faults.find((f) => profile.faults?.includes(f));
  if (hit) return { k: 'gymwhy.fault', p: { fault: { k: `fault.${hit}` } } };
  const wish: GymWish | undefined = e.goals.find((g) => profile.gymWishes?.includes(g));
  return wish ? { k: 'gymwhy.wish', p: { wish: { k: `prof.wish.${wish}` } } } : null;
}

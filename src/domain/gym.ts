import type { Fault, Msg, Profile, TFn } from './types';

export type GymTemplateKey = 'strength' | 'power' | 'mobility';
export type LoadKind = 'weight' | 'band' | 'bodyweight';

/** Names live in the translation files under gym.ex.<id>; template titles under gym.tpl.<key>. */
export interface GymExercise {
  id: string;
  sets: number;
  repsLow: number;
  repsHigh: number;
  perSide: boolean;
  kind: LoadKind;
  /** Smallest sensible jump in kg when adding weight */
  step: number;
  /** Hold time in seconds instead of repetitions */
  unit?: 'sec';
  /** Golf faults this exercise is linked to */
  faults: Fault[];
}

const EX_FAULTS: Record<string, Fault[]> = {
  'hip-9090': ['earlyExt', 'limitedTurn'],
  'hip-thrust': ['earlyExt', 'slide'],
  thoracic: ['limitedTurn'],
  'mb-throw': ['lowSpeed'],
  woodchop: ['lowSpeed'],
  landmine: ['lowSpeed'],
  'box-jump': ['lowSpeed'],
  'dead-bug': ['backStrain'],
  'side-plank': ['backStrain'],
  pallof: ['backStrain'],
};

function ex(
  id: string, sets: number, repsLow: number, repsHigh: number,
  kind: LoadKind, step = 0, perSide = false,
): GymExercise {
  return { id, sets, repsLow, repsHigh, perSide, kind, step, faults: EX_FAULTS[id] ?? [], ...(id === 'side-plank' ? { unit: 'sec' as const } : {}) };
}

export const GYM_TEMPLATES: Record<GymTemplateKey, { exercises: GymExercise[] }> = {
  strength: {
    exercises: [
      ex('squat', 3, 6, 8, 'weight', 2.5),
      ex('rdl', 3, 8, 10, 'weight', 2.5),
      ex('hip-thrust', 3, 8, 10, 'weight', 2.5),
      ex('split-squat', 3, 8, 10, 'weight', 2, true),
      ex('row', 3, 10, 12, 'weight', 2, true),
      ex('pallof', 3, 10, 12, 'band', 0, true),
    ],
  },
  power: {
    exercises: [
      ex('mb-throw', 3, 6, 6, 'weight', 1, true),
      ex('box-jump', 3, 4, 4, 'bodyweight'),
      ex('woodchop', 3, 8, 10, 'weight', 2.5, true),
      ex('landmine', 3, 6, 8, 'weight', 2.5, true),
    ],
  },
  mobility: {
    exercises: [
      ex('thoracic', 2, 10, 10, 'bodyweight', 0, true),
      ex('hip-9090', 2, 10, 10, 'bodyweight', 0, true),
      ex('shoulder-car', 2, 5, 5, 'bodyweight', 0, true),
      ex('ankle-rocks', 2, 10, 10, 'bodyweight', 0, true),
      ex('dead-bug', 3, 8, 8, 'bodyweight', 0, true),
      ex('side-plank', 3, 30, 30, 'bodyweight', 0, true),
    ],
  },
};

/** "3 × 6–8", with "each side" where it applies. */
export function prescription(e: GymExercise, t: TFn): string {
  const n = e.repsLow === e.repsHigh ? `${e.repsLow}` : `${e.repsLow}–${e.repsHigh}`;
  const reps = e.unit === 'sec' ? t('gym.secUnit', { n }) : n;
  return `${e.sets} × ${reps}${e.perSide ? ` ${t('gym.eachSide')}` : ''}`;
}

/**
 * Why an exercise is in the plan: only the player's own words (named faults, back care, a sore back).
 * Returns null when nothing the player said ties to it, so no reason is invented.
 */
export function gymWhy(e: GymExercise, profile: Pick<Profile, 'faults' | 'gymWishes' | 'injuries'>): Msg | null {
  if (e.faults.includes('backStrain')) {
    if (profile.gymWishes?.includes('backCare')) return { k: 'gymwhy.backCare' };
    if (profile.injuries?.includes('back')) return { k: 'gymwhy.backSore' };
  }
  const hit = e.faults.find((f) => profile.faults?.includes(f));
  return hit ? { k: 'gymwhy.fault', p: { fault: { k: `fault.${hit}` } } } : null;
}

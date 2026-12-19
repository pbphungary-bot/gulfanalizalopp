import type { BodyArea, Fault, GymWish } from './types';

/**
 * The gym exercise library, written by hand. Names and card text live in src/i18n/gym.ts under gym.ex.<id>.
 * General training guidance, not medical advice: the planner only leaves exercises out for sore areas,
 * it never prescribes anything for an injury.
 */

export type GymTemplateKey = 'strength' | 'power' | 'mobility';
export type LoadKind = 'weight' | 'band' | 'bodyweight';

/** What the exercise needs. 'none' is bodyweight (a mat, a wall, a chair or a golf club at most). 'gym' means gym kit: cable, barbell, medicine ball, box, kettlebell. */
export const EQUIPMENT = ['none', 'band', 'dumbbell', 'gym'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const MUSCLES = [
  'glutes', 'hamstrings', 'quads', 'adductors', 'calves', 'hips', 'core', 'obliques',
  'lowBack', 'upperBack', 'lats', 'shoulders', 'chest', 'arms', 'tspine',
] as const;
export type Muscle = (typeof MUSCLES)[number];

/** Movement pattern. The planner fills one slot per pattern so a session stays balanced. */
export type Pattern =
  | 'squat' | 'hinge' | 'glute' | 'lunge' | 'pull' | 'push' | 'shoulder' | 'antiRot' | 'core' | 'balance'
  | 'throw' | 'jump' | 'rotation'
  | 'tspine' | 'hip' | 'ankle';

export type Level = 1 | 2 | 3;

export interface GymExercise {
  id: string;
  /** The workout type it belongs to */
  cat: GymTemplateKey;
  pattern: Pattern;
  equip: Equipment;
  /** 1 beginner, 2 intermediate, 3 advanced */
  level: Level;
  sets: number;
  repsLow: number;
  repsHigh: number;
  perSide: boolean;
  kind: LoadKind;
  /** Smallest sensible jump in kg when adding weight */
  step: number;
  /** Hold or carry time in seconds instead of repetitions */
  unit?: 'sec';
  muscles: Muscle[];
  /** Gym goals (the player's gym wishes) this exercise serves */
  goals: GymWish[];
  /** Golf faults this exercise is linked to */
  faults: Fault[];
  /** Body areas it loads: left out of the plan when the player marked one of them as sore */
  avoid: BodyArea[];
}

/** "3x6-8", "3x8e" (each side), "3x30s" (seconds), "3x30-40se" (seconds, each side). */
export function parseDose(dose: string): Pick<GymExercise, 'sets' | 'repsLow' | 'repsHigh' | 'perSide' | 'unit'> {
  const m = /^(\d)x(\d+)(?:-(\d+))?(s?)(e?)$/.exec(dose);
  if (!m) throw new Error(`bad dose ${dose}`);
  const lo = parseInt(m[2], 10);
  return {
    sets: parseInt(m[1], 10), repsLow: lo, repsHigh: m[3] ? parseInt(m[3], 10) : lo,
    perSide: m[5] === 'e', ...(m[4] ? { unit: 'sec' as const } : {}),
  };
}

function x(
  id: string, cat: GymTemplateKey, pattern: Pattern, equip: Equipment, kind: LoadKind, level: Level, dose: string,
  muscles: Muscle[], goals: GymWish[], faults: Fault[] = [], avoid: BodyArea[] = [], step = 0,
): GymExercise {
  return { id, cat, pattern, equip, kind, level, ...parseDose(dose), step, muscles, goals, faults, avoid };
}

const S = 'strength', P = 'power', M = 'mobility';

export const GYM_LIBRARY: GymExercise[] = [
  // ── Strength: squat ──────────────────────────────────────────────
  x('squat', S, 'squat', 'gym', 'weight', 2, '3x6-8', ['quads', 'glutes', 'core'], ['strength'], [], ['knee', 'back'], 2.5),
  x('goblet-squat', S, 'squat', 'dumbbell', 'weight', 1, '3x8-12', ['quads', 'glutes', 'core'], ['strength'], [], ['knee'], 2),
  x('bw-squat', S, 'squat', 'none', 'bodyweight', 1, '3x12-15', ['quads', 'glutes'], ['strength'], [], ['knee']),
  x('cossack-squat', S, 'squat', 'none', 'bodyweight', 3, '3x5-6e', ['adductors', 'quads', 'hips'], ['hipMobility', 'strength'], ['slide'], ['knee', 'hip']),
  // ── Strength: hinge ──────────────────────────────────────────────
  x('rdl', S, 'hinge', 'gym', 'weight', 2, '3x8-10', ['hamstrings', 'glutes', 'lowBack'], ['strength', 'glutes'], ['earlyExt'], ['back'], 2.5),
  x('trap-bar-deadlift', S, 'hinge', 'gym', 'weight', 2, '3x5-6', ['glutes', 'hamstrings', 'quads', 'upperBack'], ['strength', 'power'], ['lowSpeed'], ['back'], 5),
  x('db-rdl', S, 'hinge', 'dumbbell', 'weight', 1, '3x8-10', ['hamstrings', 'glutes'], ['strength', 'glutes'], ['earlyExt'], ['back'], 2),
  x('sl-rdl', S, 'hinge', 'dumbbell', 'weight', 2, '3x8e', ['hamstrings', 'glutes', 'hips'], ['balance', 'glutes'], ['slide', 'earlyExt'], ['back'], 2),
  x('band-good-morning', S, 'hinge', 'band', 'band', 1, '3x12-15', ['hamstrings', 'glutes', 'lowBack'], ['glutes', 'backCare'], ['earlyExt'], ['back']),
  x('hinge-dowel', S, 'hinge', 'none', 'bodyweight', 1, '2x10', ['hamstrings', 'lowBack'], ['backCare'], ['earlyExt']),
  x('cable-pull-through', S, 'hinge', 'gym', 'weight', 1, '3x12', ['glutes', 'hamstrings'], ['glutes'], ['earlyExt'], [], 2.5),
  x('deadlift', S, 'hinge', 'gym', 'weight', 2, '3x5', ['glutes', 'hamstrings', 'lowBack', 'upperBack'], ['strength', 'power'], ['lowSpeed', 'earlyExt'], ['back'], 5),
  // ── Strength: glutes ─────────────────────────────────────────────
  x('hip-thrust', S, 'glute', 'dumbbell', 'weight', 2, '3x8-10', ['glutes', 'hamstrings'], ['glutes', 'strength'], ['earlyExt', 'slide'], [], 2.5),
  x('glute-bridge', S, 'glute', 'none', 'bodyweight', 1, '3x12-15', ['glutes', 'hamstrings'], ['glutes', 'backCare'], ['earlyExt']),
  x('hamstring-bridge', S, 'glute', 'none', 'bodyweight', 1, '3x8-10', ['hamstrings', 'glutes'], ['glutes', 'backCare'], ['earlyExt']),
  x('sl-glute-bridge', S, 'glute', 'none', 'bodyweight', 2, '3x8-10e', ['glutes', 'hamstrings', 'core'], ['glutes', 'balance'], ['earlyExt', 'slide']),
  x('band-bridge', S, 'glute', 'band', 'band', 1, '3x12-15', ['glutes', 'hips'], ['glutes'], ['earlyExt']),
  x('band-side-walk', S, 'glute', 'band', 'band', 1, '3x10-12e', ['glutes', 'hips'], ['glutes', 'balance'], ['slide']),
  x('clamshell', S, 'glute', 'band', 'band', 1, '2x15e', ['glutes', 'hips'], ['glutes', 'hipMobility'], ['slide']),
  // ── Strength: single leg ─────────────────────────────────────────
  x('split-squat', S, 'lunge', 'dumbbell', 'weight', 2, '3x8-10e', ['quads', 'glutes'], ['strength', 'balance'], ['slide'], ['knee'], 2),
  x('reverse-lunge', S, 'lunge', 'none', 'bodyweight', 1, '3x8-10e', ['quads', 'glutes'], ['strength', 'balance'], ['slide'], ['knee']),
  x('bulgarian-split-squat', S, 'lunge', 'dumbbell', 'weight', 3, '3x6-8e', ['quads', 'glutes', 'adductors'], ['strength', 'glutes'], ['slide'], ['knee'], 2),
  x('lateral-lunge', S, 'lunge', 'none', 'bodyweight', 2, '3x8e', ['adductors', 'glutes', 'quads'], ['hipMobility', 'strength'], ['slide'], ['knee', 'hip']),
  x('step-up', S, 'lunge', 'dumbbell', 'weight', 1, '3x8-10e', ['quads', 'glutes'], ['strength', 'balance'], ['slide'], ['knee'], 2),
  // ── Strength: pull ───────────────────────────────────────────────
  x('row', S, 'pull', 'dumbbell', 'weight', 1, '3x10-12e', ['upperBack', 'lats', 'arms'], ['strength', 'shoulders'], [], [], 2),
  x('cable-row', S, 'pull', 'gym', 'weight', 1, '3x10-12', ['upperBack', 'lats'], ['strength', 'shoulders'], [], [], 2.5),
  x('lat-pulldown', S, 'pull', 'gym', 'weight', 1, '3x10-12', ['lats', 'upperBack'], ['strength'], [], ['shoulder'], 2.5),
  x('inverted-row', S, 'pull', 'gym', 'bodyweight', 2, '3x8-12', ['upperBack', 'lats', 'core'], ['strength', 'shoulders']),
  x('barbell-row', S, 'pull', 'gym', 'weight', 2, '3x6-8', ['upperBack', 'lats', 'arms', 'lowBack'], ['strength', 'shoulders'], [], ['back'], 2.5),
  x('pull-up', S, 'pull', 'gym', 'bodyweight', 3, '3x5-8', ['lats', 'upperBack', 'arms', 'core'], ['strength', 'shoulders'], [], ['shoulder', 'elbow']),
  x('chest-supported-row', S, 'pull', 'dumbbell', 'weight', 1, '3x10-12', ['upperBack', 'lats', 'arms'], ['strength', 'shoulders'], [], [], 2),
  x('band-row', S, 'pull', 'band', 'band', 1, '3x12-15', ['upperBack', 'lats'], ['shoulders']),
  x('prone-ytw', S, 'pull', 'none', 'bodyweight', 1, '2x8', ['upperBack', 'shoulders'], ['shoulders']),
  // ── Strength: shoulder care ──────────────────────────────────────
  x('band-external-rotation', S, 'shoulder', 'band', 'band', 1, '2x15e', ['shoulders'], ['shoulders']),
  x('band-pull-apart', S, 'shoulder', 'band', 'band', 1, '3x15', ['upperBack', 'shoulders'], ['shoulders']),
  x('band-face-pull', S, 'shoulder', 'band', 'band', 1, '3x12-15', ['upperBack', 'shoulders'], ['shoulders']),
  x('side-lying-er', S, 'shoulder', 'dumbbell', 'weight', 1, '2x12-15e', ['shoulders'], ['shoulders'], [], [], 1),
  x('scap-push-up', S, 'shoulder', 'none', 'bodyweight', 1, '2x10-12', ['shoulders', 'chest'], ['shoulders'], [], ['wrist']),
  // ── Strength: push ───────────────────────────────────────────────
  x('bench-press', S, 'push', 'gym', 'weight', 2, '3x6-8', ['chest', 'shoulders', 'arms'], ['strength'], [], ['shoulder', 'elbow', 'wrist'], 2.5),
  x('overhead-press', S, 'push', 'gym', 'weight', 2, '3x6-8', ['shoulders', 'arms', 'core'], ['strength', 'shoulders'], [], ['shoulder', 'back'], 2.5),
  x('push-up', S, 'push', 'none', 'bodyweight', 1, '3x8-15', ['chest', 'shoulders', 'arms', 'core'], ['strength'], [], ['wrist', 'shoulder', 'elbow']),
  x('half-kneel-press', S, 'push', 'dumbbell', 'weight', 2, '3x8e', ['shoulders', 'core'], ['shoulders', 'core'], [], ['shoulder'], 1),
  x('landmine-press', S, 'push', 'gym', 'weight', 2, '3x8e', ['shoulders', 'chest', 'core'], ['shoulders', 'strength'], [], ['shoulder'], 2.5),
  // ── Strength: trunk (anti-rotation, carries) ─────────────────────
  x('pallof', S, 'antiRot', 'band', 'band', 1, '3x10-12e', ['core', 'obliques'], ['core', 'backCare'], ['backStrain']),
  x('suitcase-carry', S, 'antiRot', 'dumbbell', 'weight', 1, '3x30-40se', ['core', 'obliques', 'arms'], ['core', 'backCare', 'balance'], ['backStrain'], [], 2),
  x('farmer-carry', S, 'antiRot', 'dumbbell', 'weight', 1, '3x30-40s', ['arms', 'core', 'upperBack'], ['core', 'strength'], ['backStrain'], [], 2),
  x('bird-dog', S, 'antiRot', 'none', 'bodyweight', 1, '2x8e', ['core', 'lowBack', 'glutes'], ['core', 'backCare', 'balance'], ['backStrain']),
  // ── Strength: core ───────────────────────────────────────────────
  x('plank-pullthrough', S, 'core', 'none', 'bodyweight', 2, '3x8e', ['core', 'obliques', 'shoulders'], ['core'], ['backStrain'], ['shoulder', 'wrist']),
  x('side-plank-dip', S, 'core', 'none', 'bodyweight', 2, '3x8e', ['obliques', 'core'], ['core', 'backCare'], ['backStrain'], ['shoulder']),
  x('plank', S, 'core', 'none', 'bodyweight', 1, '3x30-45s', ['core', 'shoulders'], ['core'], ['backStrain'], ['shoulder']),
  x('mcgill-curl-up', S, 'core', 'none', 'bodyweight', 1, '3x5-6', ['core'], ['core', 'backCare'], ['backStrain'], ['neck']),
  x('hollow-hold', S, 'core', 'none', 'bodyweight', 2, '3x20-30s', ['core'], ['core'], [], ['back']),
  x('copenhagen-plank', S, 'core', 'none', 'bodyweight', 3, '3x15-20se', ['adductors', 'obliques', 'core'], ['core', 'balance'], ['slide'], ['knee', 'hip']),
  x('ab-wheel', S, 'core', 'gym', 'bodyweight', 3, '3x6-10', ['core', 'lats', 'shoulders'], ['core'], [], ['back', 'shoulder']),
  x('calf-raise', S, 'balance', 'none', 'bodyweight', 1, '3x12-15', ['calves'], ['balance', 'strength'], [], ['ankle']),

  // ── Power: throws ────────────────────────────────────────────────
  x('mb-throw', P, 'throw', 'gym', 'weight', 2, '3x6e', ['obliques', 'core', 'hips'], ['power'], ['lowSpeed'], ['back'], 1),
  x('mb-scoop-toss', P, 'throw', 'gym', 'weight', 2, '3x6e', ['glutes', 'obliques', 'core'], ['power'], ['lowSpeed'], ['back'], 1),
  x('mb-step-throw', P, 'throw', 'gym', 'weight', 3, '3x5e', ['obliques', 'glutes', 'hips'], ['power', 'balance'], ['lowSpeed', 'slide'], ['back', 'knee'], 1),
  x('mb-slam', P, 'throw', 'gym', 'weight', 1, '3x8', ['core', 'lats', 'shoulders'], ['power'], ['lowSpeed'], ['back', 'shoulder'], 1),
  // ── Power: jumps ─────────────────────────────────────────────────
  x('lateral-hop', P, 'jump', 'none', 'bodyweight', 2, '3x3e', ['glutes', 'quads', 'calves', 'hips'], ['power', 'balance'], ['slide'], ['knee', 'ankle']),
  x('box-jump', P, 'jump', 'gym', 'bodyweight', 2, '3x4', ['quads', 'glutes', 'calves'], ['power'], ['lowSpeed'], ['knee', 'ankle']),
  x('kb-swing', P, 'jump', 'gym', 'weight', 2, '3x10-12', ['glutes', 'hamstrings', 'core'], ['power', 'glutes'], ['lowSpeed', 'earlyExt'], ['back'], 4),
  x('squat-jump', P, 'jump', 'none', 'bodyweight', 2, '3x5', ['quads', 'glutes', 'calves'], ['power'], ['lowSpeed'], ['knee', 'ankle']),
  x('broad-jump', P, 'jump', 'none', 'bodyweight', 2, '3x4', ['glutes', 'hamstrings', 'quads'], ['power'], ['lowSpeed'], ['knee', 'ankle']),
  x('lateral-bound', P, 'jump', 'none', 'bodyweight', 2, '3x5e', ['glutes', 'adductors', 'calves'], ['power', 'balance'], ['lowSpeed', 'slide'], ['knee', 'ankle']),
  // ── Power: rotation ──────────────────────────────────────────────
  x('woodchop', P, 'rotation', 'gym', 'weight', 1, '3x8-10e', ['obliques', 'core', 'shoulders'], ['power', 'core'], ['lowSpeed'], ['back'], 2.5),
  x('landmine', P, 'rotation', 'gym', 'weight', 2, '3x6-8e', ['obliques', 'core', 'shoulders'], ['power'], ['lowSpeed'], ['back', 'shoulder'], 2.5),
  x('band-woodchop', P, 'rotation', 'band', 'band', 1, '3x10e', ['obliques', 'core'], ['power', 'core'], ['lowSpeed'], ['back']),
  x('band-lift', P, 'rotation', 'band', 'band', 1, '3x10e', ['obliques', 'core', 'shoulders'], ['core', 'power'], [], ['back']),
  x('band-golf-turn', P, 'rotation', 'band', 'band', 1, '3x8e', ['obliques', 'hips', 'core'], ['power'], ['lowSpeed', 'limitedTurn'], ['back']),
  x('speed-swings', P, 'rotation', 'none', 'bodyweight', 1, '3x5e', ['obliques', 'hips', 'core'], ['power'], ['lowSpeed'], ['back', 'elbow', 'wrist']),

  // ── Mobility: upper back (thoracic) ──────────────────────────────
  x('band-backswing', M, 'tspine', 'band', 'band', 1, '2x6e', ['tspine', 'obliques', 'shoulders'], ['mobility'], ['limitedTurn']),
  x('thoracic', M, 'tspine', 'none', 'bodyweight', 1, '2x10e', ['tspine', 'shoulders'], ['mobility'], ['limitedTurn']),
  x('cat-cow', M, 'tspine', 'none', 'bodyweight', 1, '2x8', ['tspine', 'lowBack'], ['mobility', 'backCare'], ['backStrain']),
  x('thread-needle', M, 'tspine', 'none', 'bodyweight', 1, '2x8e', ['tspine', 'shoulders'], ['mobility'], ['limitedTurn']),
  x('seated-rotation', M, 'tspine', 'none', 'bodyweight', 1, '2x10e', ['tspine', 'obliques'], ['mobility'], ['limitedTurn', 'overSwing']),
  x('foam-roll-tspine', M, 'tspine', 'gym', 'bodyweight', 1, '2x10', ['tspine'], ['mobility', 'backCare'], ['limitedTurn']),
  // ── Mobility: hips ───────────────────────────────────────────────
  x('hip-airplane', M, 'hip', 'none', 'bodyweight', 2, '2x5e', ['hips', 'glutes'], ['hipMobility', 'mobility'], ['limitedTurn', 'earlyExt'], ['knee']),
  x('hip-9090', M, 'hip', 'none', 'bodyweight', 1, '2x10e', ['hips'], ['hipMobility', 'mobility'], ['earlyExt', 'limitedTurn']),
  x('hip-flexor-stretch', M, 'hip', 'none', 'bodyweight', 1, '2x30se', ['hips', 'quads'], ['hipMobility', 'backCare'], ['earlyExt'], ['knee']),
  x('hip-ir-stretch', M, 'hip', 'none', 'bodyweight', 1, '2x10e', ['hips'], ['hipMobility'], ['slide', 'limitedTurn']),
  x('figure-four', M, 'hip', 'none', 'bodyweight', 1, '2x30se', ['glutes', 'hips'], ['hipMobility', 'backCare'], ['limitedTurn'], ['knee']),
  x('hip-cars', M, 'hip', 'none', 'bodyweight', 2, '2x5e', ['hips', 'core'], ['hipMobility', 'balance'], ['limitedTurn']),
  x('adductor-rock', M, 'hip', 'none', 'bodyweight', 1, '2x10e', ['adductors', 'hips'], ['hipMobility'], ['slide'], ['knee']),
  x('worlds-greatest-stretch', M, 'hip', 'none', 'bodyweight', 2, '2x5e', ['hips', 'tspine', 'hamstrings'], ['mobility', 'hipMobility'], ['limitedTurn', 'earlyExt'], ['knee']),
  x('lunge-rotation', M, 'hip', 'none', 'bodyweight', 2, '2x6e', ['hips', 'tspine', 'quads'], ['mobility', 'hipMobility', 'balance'], ['limitedTurn'], ['knee']),
  x('pelvic-tilt', M, 'hip', 'none', 'bodyweight', 1, '2x10', ['hips', 'lowBack', 'core'], ['backCare', 'mobility'], ['earlyExt']),
  // ── Mobility: shoulders and arms ─────────────────────────────────
  x('shoulder-car', M, 'shoulder', 'none', 'bodyweight', 1, '2x5e', ['shoulders'], ['shoulders', 'mobility']),
  x('wall-slide', M, 'shoulder', 'none', 'bodyweight', 1, '2x10', ['shoulders', 'upperBack'], ['shoulders', 'mobility']),
  x('band-dislocate', M, 'shoulder', 'band', 'band', 1, '2x10', ['shoulders', 'tspine'], ['shoulders', 'mobility'], [], ['shoulder']),
  x('lat-stretch', M, 'shoulder', 'none', 'bodyweight', 1, '2x30se', ['lats', 'shoulders'], ['shoulders', 'mobility']),
  x('wrist-mobility', M, 'shoulder', 'none', 'bodyweight', 1, '2x10', ['arms'], ['mobility'], [], ['wrist']),
  // ── Mobility: ankles ─────────────────────────────────────────────
  x('ankle-rocks', M, 'ankle', 'none', 'bodyweight', 1, '2x10e', ['calves'], ['mobility', 'balance']),
  // ── Mobility: trunk control ──────────────────────────────────────
  x('dead-bug', M, 'core', 'none', 'bodyweight', 1, '3x8e', ['core'], ['core', 'backCare'], ['backStrain']),
  x('side-plank', M, 'core', 'none', 'bodyweight', 1, '3x30se', ['obliques', 'core'], ['core', 'backCare'], ['backStrain'], ['shoulder']),
  x('breathing-9090', M, 'core', 'none', 'bodyweight', 1, '2x5', ['core'], ['backCare'], ['backStrain']),
  // ── Mobility: balance ────────────────────────────────────────────
  x('sl-balance', M, 'balance', 'none', 'bodyweight', 1, '3x30se', ['calves', 'hips', 'core'], ['balance'], ['slide'], ['ankle']),
  x('posture-sl-hold', M, 'balance', 'none', 'bodyweight', 2, '2x8e', ['hips', 'glutes', 'core'], ['balance'], ['slide', 'earlyExt'], ['ankle']),
  x('sl-reach', M, 'balance', 'none', 'bodyweight', 2, '2x6e', ['glutes', 'hips', 'calves'], ['balance', 'hipMobility'], ['slide'], ['ankle', 'knee']),
];

export const GYM_BY_ID: Record<string, GymExercise> = Object.fromEntries(GYM_LIBRARY.map((e) => [e.id, e]));

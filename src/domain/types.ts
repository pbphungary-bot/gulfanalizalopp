/** A value that can be dropped into a translated sentence. */
export type MsgParam =
  | string
  | number
  | Msg
  /** A number with a fixed number of decimals */
  | { n: number; d: number }
  /** A distance in metres, shown in the current unit; `unit: false` shows the number only */
  | { m: number; unit?: false }
  /** The current unit label: 'long' is m / yd, 'short' is m / ft */
  | { unit: 'long' | 'short' };

/** Language-neutral message: a dictionary key plus values. Translated only when shown. */
export interface Msg {
  k: string;
  p?: Record<string, MsgParam>;
}

export type TFn = (key: string, params?: Record<string, MsgParam>) => string;

/**
 * Where the ball lies. 'recovery' is trouble: trees, a bad lie, or a shot that can only be played out sideways.
 * A chip is not a lie: it is a short shot from near the green, from any lie.
 */
export type Lie = 'tee' | 'fairway' | 'firstcut' | 'rough' | 'fringe' | 'sand' | 'recovery' | 'green' | 'holed' | 'penalty';

export type SgCategory = 'tee' | 'approach' | 'short' | 'putting';

export const SG_LABEL: Record<SgCategory, string> = {
  tee: 'Off the tee',
  approach: 'Approach',
  short: 'Around green',
  putting: 'Putting',
};

export interface Profile {
  name: string;
  handicap: number;
  targetHandicap: number;
  practiceDaysPerWeek: number;
  practiceMinutesPerWeek: number;
  hasRange: boolean;
  hasPuttingGreen: boolean;
  hasShortGameArea: boolean;
  hasGym: boolean;
  gymDaysPerWeek: number;
  usesLaunchMonitor: boolean;
  /** Everything below is optional: a missing value means "not told", never a default answer. */
  handedness?: Handedness | null;
  /** Areas the player says they want to work on. Their own words, not measured; the coach labels it so. */
  weaknesses?: SgCategory[];
  /** Body areas to go easy on. Used for a caution note only, never to prescribe treatment. */
  injuries?: BodyArea[];
  gymWishes?: GymWish[];
  /** Swing or contact faults the player says they have. Self-reported; drills and gym work are tagged by these. */
  faults?: Fault[];
  /** Training kit the player has, besides bodyweight. Missing means "not told": the Gym switch decides (on = full gym, off = bodyweight). */
  equipment?: ('band' | 'dumbbell' | 'gym')[];
  /** Gym experience: 1 beginner, 2 intermediate, 3 advanced. Missing means "not told": easier exercises are preferred, none are hidden. */
  gymLevel?: 1 | 2 | 3 | null;
}

export const FAULTS = ['heel', 'toe', 'thin', 'fat', 'openFace', 'closedFace', 'outToIn', 'earlyExt', 'slide', 'overSwing', 'limitedTurn', 'lowSpeed', 'backStrain'] as const;
export type Fault = (typeof FAULTS)[number];
/** Things the player's own results can show. Drills carry these tags, so data can pick the drill. */
export const PATTERNS = ['missLeft', 'missRight', 'missShort', 'missLong', 'threePutt', 'shortPutts'] as const;
export type Pattern = (typeof PATTERNS)[number];
export type DrillTag = Fault | Pattern;

export type Handedness = 'right' | 'left';
export const BODY_AREAS = ['neck', 'shoulder', 'elbow', 'wrist', 'back', 'hip', 'knee', 'ankle'] as const;
export type BodyArea = (typeof BODY_AREAS)[number];
export const GYM_WISHES = ['strength', 'power', 'mobility', 'backCare', 'hipMobility', 'glutes', 'core', 'shoulders', 'balance'] as const;
export type GymWish = (typeof GYM_WISHES)[number];

export const DEFAULT_PROFILE: Profile = {
  name: '',
  handicap: 15,
  targetHandicap: 10,
  practiceDaysPerWeek: 3,
  practiceMinutesPerWeek: 240,
  hasRange: true,
  hasPuttingGreen: true,
  hasShortGameArea: true,
  hasGym: true,
  gymDaysPerWeek: 2,
  usesLaunchMonitor: false,
  handedness: null,
  weaknesses: [],
  injuries: [],
  gymWishes: [],
  faults: [],
};

export interface Round {
  id: number;
  course: string;
  playedAt: string; // ISO date
  holes: number;
  parTotal: number;
  kind: 'practice' | 'competition';
}

/** Which way a shot missed: left or right of the target line, or short or long of the hole. */
export type MissDir = 'left' | 'right' | 'short' | 'long';

/** Short-game shot types. Chosen by the player; they are different shots with different results. */
export type ShotKind = 'chip' | 'pitch' | 'flop' | 'bumprun';

export interface Shot {
  id: number;
  roundId: number;
  hole: number;
  par: number;
  shotNo: number;
  club: string;
  startLie: Lie;
  /** metres to the hole */
  startDist: number;
  endLie: Lie;
  /** metres to the hole; 0 when holed */
  endDist: number;
  penalty: number; // penalty strokes incurred by this shot
  /** Optional: which way the shot missed. Not set when it was fine or not recorded. */
  missDir?: MissDir | null;
  /** Optional, tee shots: metres the ball finished off the fairway or intended line. */
  offline?: number | null;
  /** Optional, short game: chip, pitch, flop or bump and run. */
  kind?: ShotKind | null;
}

export interface DrillLog {
  id: number;
  drillId: string;
  category: SgCategory;
  loggedAt: string;
  attempts: number;
  successes: number;
  feeling: 1 | 2 | 3 | 4 | 5; // how it felt
  note: string;
}

/** Drill text lives in the translation files under drill.<id>.name / goal / step.N / rule. */
/** The kind of shot a drill trains. A drill has one; `category` is the strokes-gained group the coach plans by. */
export const SHOT_TYPES = ['driver', 'woods', 'irons', 'pitching', 'chipping', 'sand', 'putting'] as const;
export type ShotType = (typeof SHOT_TYPES)[number];

export interface Drill {
  id: string;
  category: SgCategory;
  shot: ShotType;
  minutes: number;
  needs: 'range' | 'putting' | 'short' | 'none';
  /** Number of instruction steps in the translation files */
  steps: number;
  /** Faults and result patterns this drill works on */
  tags: DrillTag[];
  /** Dose: sets of reps, in balls or plain repetitions */
  sets: number;
  reps: number;
  repUnit: 'balls' | 'reps';
}

export interface PlannedSession {
  day: number; // 0 = Monday
  kind: 'practice' | 'gym' | 'round' | 'recovery';
  /** Only present on plans saved by older versions; titles are now built from kind and category */
  title?: string;
  minutes: number;
  category?: SgCategory;
  drillIds?: string[];
  /** Why each drill was picked, by drill id (data-based reason or the player's own words) */
  drillWhy?: Record<string, Msg>;
  gymTemplate?: 'strength' | 'power' | 'mobility';
}

export interface WeeklyPlan {
  createdAt: string;
  focus: SgCategory;
  allocation: Record<SgCategory, number>; // percentages summing to 100
  /** Messages; plans saved by older versions hold plain text instead */
  rationale: (Msg | string)[];
  sessions: PlannedSession[];
}

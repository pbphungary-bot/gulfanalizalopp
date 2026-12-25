import { MORE_DRILLS, MORE_DRILL_NUMBERS } from './drillsMore';
import type { Drill, MsgParam, ShotType, TFn } from './types';
import { longUnit, shortUnit, UnitSystem } from './units';

const BASE_DRILLS: Drill[] = [
  { id: 'tee-fairway-gate', shot: 'driver', category: 'tee', minutes: 20, needs: 'range', steps: 3, tags: ['missLeft', 'missRight'], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'tee-shape-control', shot: 'driver', category: 'tee', minutes: 20, needs: 'range', steps: 2, tags: ['openFace', 'closedFace', 'missLeft', 'missRight'], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'tee-face-alignment', shot: 'driver', category: 'tee', minutes: 15, needs: 'range', steps: 3, tags: ['openFace', 'closedFace', 'missLeft', 'missRight'], sets: 1, reps: 10, repUnit: 'balls' },
  { id: 'tee-hip-wall', shot: 'driver', category: 'tee', minutes: 10, needs: 'none', steps: 3, tags: ['earlyExt'], sets: 1, reps: 10, repUnit: 'reps' },
  { id: 'tee-slow-tempo', shot: 'driver', category: 'tee', minutes: 15, needs: 'range', steps: 3, tags: ['overSwing'], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'app-distance-ladder', shot: 'irons', category: 'approach', minutes: 15, needs: 'range', steps: 3, tags: ['missShort', 'missLong'], sets: 3, reps: 5, repUnit: 'balls' },
  { id: 'app-random-targets', shot: 'irons', category: 'approach', minutes: 20, needs: 'range', steps: 2, tags: ['missShort', 'missLong', 'missLeft', 'missRight'], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'app-pressure-ten', shot: 'irons', category: 'approach', minutes: 15, needs: 'range', steps: 2, tags: [], sets: 1, reps: 10, repUnit: 'balls' },
  { id: 'app-strike-spot', shot: 'irons', category: 'approach', minutes: 15, needs: 'range', steps: 3, tags: ['heel', 'toe'], sets: 1, reps: 10, repUnit: 'balls' },
  { id: 'app-low-point-line', shot: 'irons', category: 'approach', minutes: 15, needs: 'range', steps: 3, tags: ['fat', 'thin'], sets: 1, reps: 10, repUnit: 'balls' },
  { id: 'app-inside-path', shot: 'irons', category: 'approach', minutes: 15, needs: 'range', steps: 3, tags: ['outToIn', 'missLeft', 'missRight'], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'app-stable-base', shot: 'irons', category: 'approach', minutes: 10, needs: 'none', steps: 3, tags: ['slide'], sets: 1, reps: 10, repUnit: 'reps' },
  { id: 'short-landing-spot', shot: 'pitching', category: 'short', minutes: 20, needs: 'short', steps: 3, tags: [], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'short-updown-game', shot: 'chipping', category: 'short', minutes: 25, needs: 'short', steps: 3, tags: [], sets: 1, reps: 9, repUnit: 'balls' },
  { id: 'putt-gate-3ft', shot: 'putting', category: 'putting', minutes: 10, needs: 'putting', steps: 3, tags: ['shortPutts'], sets: 2, reps: 10, repUnit: 'balls' },
  { id: 'putt-lag-ladder', shot: 'putting', category: 'putting', minutes: 15, needs: 'putting', steps: 2, tags: ['threePutt', 'missShort', 'missLong'], sets: 3, reps: 5, repUnit: 'balls' },
  { id: 'putt-clock-5ft', shot: 'putting', category: 'putting', minutes: 15, needs: 'putting', steps: 2, tags: ['shortPutts'], sets: 1, reps: 6, repUnit: 'balls' },
];

/** The first 17 drills, then 123 more by shot type (generated, see tools/make_drills.py). 140 in all. */
export const DRILLS: Drill[] = [...BASE_DRILLS, ...MORE_DRILLS];

export const DRILL_BY_ID: Record<string, Drill> = Object.fromEntries(DRILLS.map((d) => [d.id, d]));

type P = Record<string, MsgParam>;

/**
 * Distances inside drill text. Metric drills use round metre numbers that are close to the
 * imperial ones, not exact conversions. {u} is the long unit (m / yd), {s} the short one (m / ft).
 */
const DRILL_NUMBERS: Record<string, Record<UnitSystem, P>> = {
  ...MORE_DRILL_NUMBERS,
  'tee-fairway-gate': { metric: { w: 25 }, imperial: { w: 30 } },
  'app-distance-ladder': { metric: { a: 80, b: 100, c: 120, tol: 5 }, imperial: { a: 90, b: 110, c: 130, tol: 5 } },
  'app-random-targets': { metric: { lo: 80, hi: 150, r: 15 }, imperial: { lo: 90, hi: 160, r: 15 } },
  'short-landing-spot': { metric: { d: 15, tol: 1 }, imperial: { d: 15, tol: 1 } },
  'putt-gate-3ft': { metric: { a: 1, b: 2, c: '30 cm', g: 4.3, gu: 'cm' }, imperial: { a: 3, b: 6, c: '1 ft', g: 1.7, gu: 'in' } },
  'putt-lag-ladder': { metric: { a: 6, b: 9, c: 12, t: 1 }, imperial: { a: 20, b: 30, c: 40, t: 3 } },
  'putt-clock-5ft': { metric: { a: 1.5 }, imperial: { a: 5 } },
};

/** Translated text for a drill, with distances in the player's unit system. */
/** The drill's own numbers (distances) in the player's unit system, for text and diagram labels. */
export function drillNumbers(d: Drill, system: UnitSystem = 'metric'): P {
  return { ...(DRILL_NUMBERS[d.id]?.[system] ?? {}), u: longUnit(system), s: shortUnit(system) };
}

export function drillText(d: Drill, t: TFn, system: UnitSystem = 'metric') {
  const p: P = { ...(DRILL_NUMBERS[d.id]?.[system] ?? {}), u: longUnit(system), s: shortUnit(system) };
  return {
    name: t(`drill.${d.id}.name`, p),
    goal: t(`drill.${d.id}.goal`, p),
    steps: Array.from({ length: d.steps }, (_, i) => t(`drill.${d.id}.step.${i + 1}`, p)),
    rule: t(`drill.${d.id}.rule`, p),
    setup: t(`drill.${d.id}.setup`, p),
    dose: t('drill.dose', { sets: d.sets, reps: d.reps, unit: { k: `drill.unit.${d.repUnit}` }, min: d.minutes }),
    tags: d.tags.map((g) => t(g.startsWith('miss') || g === 'threePutt' || g === 'shortPutts' ? `pattern.${g}` : `fault.${g}`)),
  };
}

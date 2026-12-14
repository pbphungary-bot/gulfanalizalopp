/**
 * Setup diagrams for drills, as pure data. Top-down view: the player stands at the bottom,
 * the target is at the top. Coordinates run 0-100 (x left to right, y top to bottom).
 * Labels are translation keys; a distance label takes its number from the drill's own numbers
 * (`p`, one of a/b/c/w/d) and a unit (`u` long, `s` short), so nothing is hardcoded in metres or yards.
 */
export type ShapeKind = 'ball' | 'target' | 'stick' | 'tee' | 'hole' | 'marker' | 'line' | 'arrow';

export interface Shape {
  k: ShapeKind;
  x: number;
  y: number;
  /** End point for stick / line / arrow. */
  x2?: number;
  y2?: number;
  /** Radius for target (percent of panel width). */
  r?: number;
  /** Translation key shown next to the shape. */
  label?: string;
  /** Distance label: which drill number to show and in which unit. */
  p?: 'a' | 'b' | 'c' | 'w' | 'd';
  unit?: 'u' | 's';
}

export const SHAPE_KINDS: ShapeKind[] = ['ball', 'target', 'stick', 'tee', 'hole', 'marker', 'line', 'arrow'];

const ball = (x: number, y: number, label?: string): Shape => ({ k: 'ball', x, y, label });
const target = (x: number, y: number, r: number, label?: string, p?: Shape['p'], unit?: Shape['unit']): Shape => ({ k: 'target', x, y, r, label, p, unit });
const stick = (x: number, y: number, x2: number, y2: number, label?: string): Shape => ({ k: 'stick', x, y, x2, y2, label });
const tee = (x: number, y: number): Shape => ({ k: 'tee', x, y });
const hole = (x: number, y: number, label?: string): Shape => ({ k: 'hole', x, y, label });
const marker = (x: number, y: number, label: string, p?: Shape['p'], unit?: Shape['unit']): Shape => ({ k: 'marker', x, y, label, p, unit });
const line = (x: number, y: number, x2: number, y2: number, label?: string): Shape => ({ k: 'line', x, y, x2, y2, label });
const arrow = (x: number, y: number, x2: number, y2: number): Shape => ({ k: 'arrow', x, y, x2, y2 });

/** Drills with no floor layout (posture or tempo work) have no diagram; none is shown for them. */
export const DIAGRAMS: Record<string, Shape[]> = {
  'tee-fairway-gate': [
    stick(32, 8, 32, 40), stick(68, 8, 68, 40), marker(50, 22, 'diagram.width', 'w', 'u'),
    ball(50, 86, 'diagram.start'), arrow(50, 80, 50, 46),
  ],
  'tee-shape-control': [
    target(50, 14, 7, 'diagram.target'), stick(50, 34, 50, 62, 'diagram.aim'),
    ball(50, 86, 'diagram.start'),
  ],
  'tee-face-alignment': [
    stick(22, 72, 78, 72, 'diagram.clubA'), stick(22, 88, 78, 88, 'diagram.clubB'),
    ball(50, 80, 'diagram.start'), arrow(50, 66, 50, 18),
  ],
  'app-distance-ladder': [
    target(50, 12, 6, undefined, 'c', 'u'), target(50, 34, 7, undefined, 'b', 'u'), target(50, 58, 8, undefined, 'a', 'u'),
    ball(50, 90, 'diagram.start'),
  ],
  'app-random-targets': [
    target(22, 16, 7, 'diagram.target'), target(72, 24, 7), target(46, 40, 7), target(82, 52, 7), target(30, 58, 7),
    ball(50, 90, 'diagram.start'),
  ],
  'app-pressure-ten': [
    target(50, 18, 5, 'diagram.target'), ball(50, 86, 'diagram.start'), arrow(50, 80, 50, 26),
  ],
  'app-strike-spot': [
    marker(50, 22, 'diagram.faceSpray'), ball(50, 76, 'diagram.start'), arrow(50, 68, 50, 34),
  ],
  'app-low-point-line': [
    line(14, 62, 86, 62, 'diagram.groundLine'), ball(60, 76, 'diagram.start'), arrow(60, 70, 60, 26),
  ],
  'app-inside-path': [
    marker(72, 72, 'diagram.cover'), ball(50, 78, 'diagram.start'), arrow(32, 90, 56, 70), arrow(50, 70, 50, 20),
  ],
  'short-landing-spot': [
    hole(50, 14, 'diagram.hole'), marker(50, 46, 'diagram.towel', 'd', 'u'), ball(50, 88, 'diagram.start'),
    arrow(50, 80, 50, 54),
  ],
  'short-updown-game': [
    hole(50, 16, 'diagram.flag'), ball(20, 70), ball(40, 84), ball(62, 74), ball(82, 60), ball(30, 48), ball(74, 36),
  ],
  'putt-gate-3ft': [
    hole(50, 10, 'diagram.hole'), tee(45, 52), tee(55, 52), ball(50, 86, 'diagram.start'), arrow(50, 80, 50, 22),
    marker(78, 52, 'diagram.gate'),
  ],
  'putt-lag-ladder': [
    hole(50, 12, 'diagram.hole'), marker(50, 36, 'diagram.dist', 'a', 's'), marker(50, 58, 'diagram.dist', 'b', 's'),
    marker(50, 82, 'diagram.dist', 'c', 's'),
  ],
  'putt-clock-5ft': [
    hole(50, 50, 'diagram.hole'), ball(50, 22), ball(76, 36), ball(76, 64), ball(50, 78), ball(24, 64), ball(24, 36),
  ],
};

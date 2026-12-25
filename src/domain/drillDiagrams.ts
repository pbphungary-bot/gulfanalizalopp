/**
 * Setup diagrams for drills, as pure data. Top-down view: the player stands at the bottom,
 * the target is at the top. Coordinates run 0-100 (x left to right, y top to bottom).
 * Labels are translation keys; a distance label takes its number from the drill's own numbers
 * (`p`, one of a/b/c/w/d) and a unit (`u` long, `s` short), so nothing is hardcoded in metres or yards.
 * `text` is a short figure shown inside a ball (1, 2, 3 ...), not translated.
 */
export type ShapeKind =
  | 'zone' | 'ball' | 'target' | 'stick' | 'cone' | 'tee' | 'hole' | 'towel' | 'cover'
  | 'club' | 'mark' | 'line' | 'arrow' | 'dim';
export type ZoneTone = 'fairway' | 'green' | 'teebox' | 'face';
/** Where a label sits relative to its shape. Lines and dimensions always label above their middle. */
export type LabelAt = 'r' | 'l' | 't' | 'b';

export interface Shape {
  k: ShapeKind;
  x: number;
  y: number;
  /** End point (line, arrow, dim, stick, club) or opposite corner (zone). */
  x2?: number;
  y2?: number;
  /** Radius for target (percent of panel width). */
  r?: number;
  tone?: ZoneTone;
  label?: string;
  at?: LabelAt;
  text?: string;
  p?: 'a' | 'b' | 'c' | 'w' | 'd';
  unit?: 'u' | 's';
}

/**
 * Sentences shown under a picture, for numbers that do not fit on it. Translation keys, filled from the drill's own
 * numbers; only drills whose text states a distance have one.
 */
export const DIAGRAM_NOTES: Record<string, string[]> = {
  'putt-gate-3ft': ['diagram.gateNote', 'diagram.startsAt'],
  'app-random-targets': ['diagram.range'],
};

export const SHAPE_KINDS: ShapeKind[] = [
  'zone', 'ball', 'target', 'stick', 'cone', 'tee', 'hole', 'towel', 'cover', 'club', 'mark', 'line', 'arrow', 'dim',
];
export const NEEDS_END: ShapeKind[] = ['stick', 'club', 'line', 'arrow', 'dim', 'zone'];

type Num = Pick<Shape, 'p' | 'unit'>;
const zone = (x: number, y: number, x2: number, y2: number, tone: ZoneTone, label?: string): Shape => ({ k: 'zone', x, y, x2, y2, tone, label });
const ball = (x: number, y: number, label?: string, at?: LabelAt, text?: string, n?: Num): Shape => ({ k: 'ball', x, y, label, at, text, ...n });
const target = (x: number, y: number, r: number, label?: string, n?: Num, at?: LabelAt): Shape => ({ k: 'target', x, y, r, label, at, ...n });
const stick = (x: number, y: number, x2: number, y2: number, label?: string, at?: LabelAt): Shape => ({ k: 'stick', x, y, x2, y2, label, at });
const cone = (x: number, y: number, label?: string, at?: LabelAt): Shape => ({ k: 'cone', x, y, label, at });
const tee = (x: number, y: number, label?: string, at?: LabelAt): Shape => ({ k: 'tee', x, y, label, at });
const hole = (x: number, y: number, label?: string, at?: LabelAt): Shape => ({ k: 'hole', x, y, label, at });
const towel = (x: number, y: number, label?: string, n?: Num, at?: LabelAt): Shape => ({ k: 'towel', x, y, label, at, ...n });
const cover = (x: number, y: number, label?: string, at?: LabelAt): Shape => ({ k: 'cover', x, y, label, at });
const club = (x: number, y: number, x2: number, y2: number, label?: string, at?: LabelAt): Shape => ({ k: 'club', x, y, x2, y2, label, at });
const mark = (x: number, y: number, label?: string, at?: LabelAt): Shape => ({ k: 'mark', x, y, label, at });
const line = (x: number, y: number, x2: number, y2: number, label?: string): Shape => ({ k: 'line', x, y, x2, y2, label });
const arrow = (x: number, y: number, x2: number, y2: number, label?: string): Shape => ({ k: 'arrow', x, y, x2, y2, label });
const dim = (x: number, y: number, x2: number, y2: number, label?: string, n?: Num): Shape => ({ k: 'dim', x, y, x2, y2, label, ...n });

const FAIRWAY = zone(24, 0, 76, 100, 'fairway');

/** Drills with no floor layout (posture or tempo work) have no diagram; none is shown for them. */
export const DIAGRAMS: Record<string, Shape[]> = {
  'tee-fairway-gate': [
    FAIRWAY, zone(38, 80, 62, 100, 'teebox'),
    cone(38, 38), cone(62, 38), dim(38, 38, 62, 38, 'diagram.width', { p: 'w', unit: 'u' }),
    target(50, 10, 4, 'diagram.target'),
    arrow(50, 78, 50, 18), ball(50, 88, 'diagram.start', 'r'),
  ],
  'tee-shape-control': [
    FAIRWAY, zone(38, 80, 62, 100, 'teebox'),
    target(50, 10, 4, 'diagram.target'), stick(50, 42, 50, 56, 'diagram.aim'),
    arrow(50, 78, 50, 20), ball(50, 88, 'diagram.start', 'r'),
  ],
  'tee-face-alignment': [
    FAIRWAY, club(38, 50, 38, 94, 'diagram.clubA', 'l'), club(62, 50, 62, 94, 'diagram.clubB', 'r'),
    target(50, 10, 4, 'diagram.target'), arrow(50, 72, 50, 20), ball(50, 80, 'diagram.start', 'r'),
  ],
  'app-distance-ladder': [
    FAIRWAY, target(50, 12, 5, 'diagram.dist', { p: 'c', unit: 'u' }), target(50, 34, 6, 'diagram.dist', { p: 'b', unit: 'u' }),
    target(50, 58, 7, 'diagram.dist', { p: 'a', unit: 'u' }), ball(50, 90, 'diagram.start'),
  ],
  'app-random-targets': [
    FAIRWAY, target(38, 14, 6, 'diagram.target'), target(62, 30, 6), target(44, 46, 6), target(66, 58, 6), target(36, 66, 6),
    ball(50, 90, 'diagram.start'), dim(82, 90, 82, 14, 'diagram.rangeShort'),
  ],
  'app-pressure-ten': [
    FAIRWAY, target(50, 16, 4, 'diagram.target'), arrow(50, 78, 50, 24), ball(50, 88, 'diagram.start', 'r'),
  ],
  'app-strike-spot': [
    zone(14, 18, 86, 80, 'face', 'diagram.faceSpray'),
    mark(24, 52, 'diagram.heel', 'b'), mark(50, 52, 'diagram.centre', 'b'), mark(76, 52, 'diagram.toe', 'b'),
  ],
  'app-low-point-line': [
    FAIRWAY, line(30, 54, 70, 54, 'diagram.groundLine'), arrow(50, 76, 50, 20), ball(50, 84, 'diagram.start', 'r'),
    target(50, 10, 4, 'diagram.target'),
  ],
  'app-inside-path': [
    FAIRWAY, cover(68, 52, 'diagram.cover', 'r'), arrow(30, 94, 46, 78, 'diagram.swingPath'),
    arrow(50, 66, 50, 18), ball(50, 74, 'diagram.start', 'r'), target(50, 10, 4, 'diagram.target'),
  ],
  'short-landing-spot': [
    FAIRWAY, zone(24, 2, 76, 52, 'green', 'diagram.green'), hole(50, 16, 'diagram.hole', 'r'),
    towel(50, 40, 'diagram.towel', { p: 'd', unit: 'u' }, 'r'), arrow(50, 80, 50, 46), ball(50, 88, 'diagram.start', 'r'),
  ],
  'short-updown-game': [
    zone(8, 4, 92, 70, 'green', 'diagram.green'), hole(50, 22, 'diagram.flag', 'r'),
    ball(22, 56, undefined, undefined, '1'), ball(40, 62, undefined, undefined, '2'), ball(62, 60, undefined, undefined, '3'),
    ball(80, 52, undefined, undefined, '4'), ball(30, 40, undefined, undefined, '5'), ball(72, 38, undefined, undefined, '6'),
  ],
  'putt-gate-3ft': [
    zone(8, 2, 92, 100, 'green'), hole(50, 12, 'diagram.hole', 'r'), tee(44, 56), tee(56, 56, 'diagram.gate', 'r'),
    arrow(50, 80, 50, 20), ball(50, 86, 'diagram.start', 'r'),
    // markers: {c} from the ball to the gate, {a} from the ball to the hole (the full wording is in DIAGRAM_NOTES)
    dim(26, 86, 26, 56, 'diagram.dim', { p: 'c' }), dim(76, 86, 76, 12, 'diagram.dist', { p: 'a', unit: 's' }),
  ],
  'putt-lag-ladder': [
    zone(8, 2, 92, 100, 'green'), hole(50, 12, 'diagram.hole', 'r'),
    ball(50, 36, 'diagram.dist', 'r', undefined, { p: 'a', unit: 's' }), ball(50, 58, 'diagram.dist', 'r', undefined, { p: 'b', unit: 's' }),
    ball(50, 82, 'diagram.dist', 'r', undefined, { p: 'c', unit: 's' }),
  ],
  'putt-clock-5ft': [
    zone(8, 2, 92, 100, 'green'), dim(50, 50, 50, 28, 'diagram.dist', { p: 'a', unit: 's' }), hole(50, 50, 'diagram.hole', 'b'),
    ball(50, 22, undefined, undefined, '1'), ball(76, 36, undefined, undefined, '2'), ball(76, 64, undefined, undefined, '3'),
    ball(50, 78, undefined, undefined, '4'), ball(24, 64, undefined, undefined, '5'), ball(24, 36, undefined, undefined, '6'),
  ],
};

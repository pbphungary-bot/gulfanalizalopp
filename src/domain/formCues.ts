/**
 * Form pictures: a side-view stick figure that shows each cue of an exercise twice, once the wrong way (red) and once
 * the right way (green). Pure data and geometry, no React. Pilot for the Romanian deadlift (card id `rdl`).
 * Angles are degrees from straight up, positive toward the front (the way the figure faces); positions are 0-100.
 * The poses are an illustration of a general technique cue, not a measurement of the player.
 */

export interface Pose {
  /** Segment angles. */
  shin: number; thigh: number; torso: number; arm: number;
  /** Spine bend: the lower back segment turns `bend` less, the upper `bend` more (positive = rounded). */
  bend: number;
  /** Head angle relative to the upper back (negative = looking up, positive = chin dropped). */
  neck: number;
}

export interface Joints {
  toe: [number, number]; ankle: [number, number]; knee: [number, number]; hip: [number, number];
  mid: [number, number]; shoulder: [number, number]; head: [number, number]; hand: [number, number];
}

export const FIGURE = { ankleX: 36, floorY: 90, shin: 22, thigh: 23, torso: 28, head: 8, arm: 23 } as const;

const dir = (deg: number): [number, number] => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];
const step = (p: [number, number], deg: number, len: number): [number, number] => {
  const [dx, dy] = dir(deg);
  return [p[0] + dx * len, p[1] + dy * len];
};

export function joints(p: Pose): Joints {
  const ankle: [number, number] = [FIGURE.ankleX, FIGURE.floorY - 4];
  const knee = step(ankle, p.shin, FIGURE.shin);
  const hip = step(knee, p.thigh, FIGURE.thigh);
  const mid = step(hip, p.torso - p.bend, FIGURE.torso / 2);
  const upper = p.torso + p.bend;
  const shoulder = step(mid, upper, FIGURE.torso / 2);
  const head = step(shoulder, upper + p.neck, FIGURE.head + 4);
  const hand = step(shoulder, p.arm, FIGURE.arm);
  return { toe: [FIGURE.ankleX + 9, FIGURE.floorY], ankle, knee, hip, mid, shoulder, head, hand };
}

/** What part of the body a cue lights up. */
export type Mark = 'spine' | 'bar' | 'knee' | 'neck';

export interface Cue {
  id: string;
  mark: Mark;
  /** Only the fields that differ from the exercise's right-hand pose. */
  wrong: Partial<Pose>;
}

export interface FormSet {
  /** The correct pose at the working position. */
  right: Pose;
  cues: Cue[];
}

export const FORM_CUES: Record<string, FormSet> = {
  rdl: {
    right: { shin: 6, thigh: -34, torso: 58, arm: 188, bend: 0, neck: 0 },
    cues: [
      { id: 'back', mark: 'spine', wrong: { bend: 32, neck: 30 } },
      { id: 'bar', mark: 'bar', wrong: { arm: 160 } },
      { id: 'hips', mark: 'knee', wrong: { shin: 24, thigh: -4, torso: 50 } },
      { id: 'neck', mark: 'neck', wrong: { neck: -42 } },
    ],
  },
};

export const poseFor = (set: FormSet, cue: Cue, wrong: boolean): Pose => ({ ...set.right, ...(wrong ? cue.wrong : {}) });

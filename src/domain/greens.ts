import { M_PER_YD } from './units';
import type { Shot, ShotKind } from './types';

/** Putt distance bands in metres. Shown in feet or metres by the unit setting. */
export const PUTT_BAND_EDGES_M = [1, 2, 4, 8];

export interface PuttBand {
  loM: number;
  /** null for the open-ended last band */
  hiM: number | null;
  putts: number;
  made: number;
}

export const SHOT_KINDS: ShotKind[] = ['chip', 'pitch', 'flop', 'bumprun'];

/** One short-game shot type: how many, how often it finished on the green, and how close. */
export interface KindStats {
  kind: ShotKind;
  shots: number;
  /** Finished on the green or holed */
  onGreen: number;
  holed: number;
  /** Average distance to the hole of shots that finished on the green, metres */
  avgProximityM: number | null;
}

export interface GreenStats {
  /** Holes that were holed out and have at least one recorded shot */
  holes: number;
  puttsPerHole: number | null;
  /** Share of holes with a putt that took exactly one (0..1) */
  onePuttShare: number | null;
  threePuttHoles: number;
  /** Average distance of the first putt of each hole, metres */
  firstPuttAvgM: number | null;
  bands: PuttBand[];
  /** Missed putts where the player recorded which way it missed */
  misses: { short: number; long: number; left: number; right: number; total: number };
  /** Short-game shots: inside about 30 yards from off the green, not with the putter, or marked with a shot type */
  chips: number;
  /** The same shots split by the shot type the player marked, and how many were not marked */
  byKind: KindStats[];
  unmarkedShortGame: number;
  /** Shots played with the putter from off the green (fringe, fairway, rough) */
  putterFromOffGreen: number;
}

export interface TeeStats {
  /** Tee shots on par 4s and 5s */
  attempts: number;
  fairways: number;
  missLeft: number;
  missRight: number;
  /** Average metres off the fairway where the player recorded it */
  avgOfflineM: number | null;
  offlineCount: number;
}

const holeKey = (s: Shot) => `${s.roundId}:${s.hole}`;

function byHole(shots: Shot[]): Shot[][] {
  const map = new Map<string, Shot[]>();
  for (const s of shots) map.set(holeKey(s), [...(map.get(holeKey(s)) ?? []), s]);
  return [...map.values()].map((list) => list.sort((a, b) => a.shotNo - b.shotNo));
}

/** Putting and short-game numbers from every recorded shot. Pure: the same shots give the same numbers. */
export function summarizeGreens(shots: Shot[]): GreenStats {
  const edges = PUTT_BAND_EDGES_M;
  const bands: PuttBand[] = [0, ...edges].map((lo, i) => ({ loM: lo, hiM: i < edges.length ? edges[i] : null, putts: 0, made: 0 }));
  const misses = { short: 0, long: 0, left: 0, right: 0, total: 0 };
  let holes = 0, puttTotal = 0, withPutt = 0, onePutt = 0, threePutt = 0, firstSum = 0, firstN = 0;

  for (const list of byHole(shots)) {
    const putts = list.filter((s) => s.startLie === 'green');
    if (list.some((s) => s.endLie === 'holed')) {
      holes++;
      puttTotal += putts.length;
      if (putts.length >= 1) withPutt++;
      if (putts.length === 1) onePutt++;
      if (putts.length >= 3) threePutt++;
    }
    if (putts.length >= 1) { firstSum += putts[0].startDist; firstN++; }
    for (const p of putts) {
      const band = bands.find((b) => p.startDist >= b.loM && (b.hiM === null || p.startDist < b.hiM)) ?? bands[bands.length - 1];
      band.putts++;
      if (p.endLie === 'holed') band.made++;
      else if (p.missDir) { misses[p.missDir]++; misses.total++; }
    }
  }

  const shortGame = 30 * M_PER_YD;
  const shortShots = shots.filter((s) => s.startLie !== 'green' && s.startLie !== 'tee' && s.club !== 'Putter' && (s.startDist <= shortGame || !!s.kind));
  return {
    holes,
    puttsPerHole: holes ? puttTotal / holes : null,
    onePuttShare: withPutt ? onePutt / withPutt : null,
    threePuttHoles: threePutt,
    firstPuttAvgM: firstN ? firstSum / firstN : null,
    bands,
    misses,
    chips: shortShots.length,
    byKind: SHOT_KINDS.map((kind) => {
      const own = shortShots.filter((s) => s.kind === kind);
      const on = own.filter((s) => s.endLie === 'green' || s.endLie === 'holed');
      const prox = own.filter((s) => s.endLie === 'green').map((s) => s.endDist);
      return {
        kind, shots: own.length, onGreen: on.length, holed: own.filter((s) => s.endLie === 'holed').length,
        avgProximityM: prox.length ? prox.reduce((a, b) => a + b, 0) / prox.length : null,
      };
    }).filter((k) => k.shots > 0),
    unmarkedShortGame: shortShots.filter((s) => !s.kind).length,
    putterFromOffGreen: shots.filter((s) => s.club === 'Putter' && s.startLie !== 'green').length,
  };
}

/** Fairways and tee-shot misses from the first shot of each par 4 and par 5. */
export function summarizeTee(shots: Shot[]): TeeStats {
  const tee = shots.filter((s) => s.startLie === 'tee' && s.shotNo === 1 && s.par >= 4);
  const off = tee.filter((s) => s.offline !== null && s.offline !== undefined).map((s) => s.offline as number);
  return {
    attempts: tee.length,
    fairways: tee.filter((s) => s.endLie === 'fairway').length,
    missLeft: tee.filter((s) => s.endLie !== 'fairway' && s.missDir === 'left').length,
    missRight: tee.filter((s) => s.endLie !== 'fairway' && s.missDir === 'right').length,
    avgOfflineM: off.length ? off.reduce((a, b) => a + b, 0) / off.length : null,
    offlineCount: off.length,
  };
}

export const hasGreenData = (g: GreenStats, t: TeeStats) => g.bands.some((b) => b.putts > 0) || g.chips > 0 || g.putterFromOffGreen > 0 || t.attempts > 0;

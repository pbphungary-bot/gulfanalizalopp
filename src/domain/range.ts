import { DISTANCE_CLUBS } from './clubs';
import { isZip, normalizeClub, norm, parseNumber, Table } from './importer';
import { KMH_PER_MPH, M_PER_FT, M_PER_YD } from './units';

/**
 * Range sessions. Everything is stored in SI-ish units: distances in metres, speeds in km/h, angles in degrees,
 * spin in rpm. A missing value is null and is never read as zero.
 * Signs follow the file or the player: side and sidespin positive = right, path positive = in-to-out,
 * face positive = open. Left-handed players: keep the sign your monitor shows.
 */
export interface RangeShot {
  id?: number;
  sessionId?: number;
  club: string;
  /** Free label to compare shot groups, e.g. "after hip mobility". Empty when not grouped. */
  group: string;
  carryM: number;
  totalM: number | null;
  sideM: number | null;
  clubSpeedKmh: number | null;
  ballSpeedKmh: number | null;
  smash: number | null;
  pathDeg: number | null;
  faceDeg: number | null;
  backspin: number | null;
  sidespin: number | null;
  launchDeg: number | null;
  /** Left out of the numbers (mishit); still stored and can be put back */
  excluded: boolean;
}

export interface RangeSession {
  id: number;
  date: string; // ISO
  goal: string;
  notes: string;
}


/* ---------- reading numbers with direction letters ---------- */

/** "3.2 IO" -> 3.2, "3.2 OI" -> -3.2, "-3" -> -3. Returns NaN when there is no number. */
export function parseDirectional(raw: string, positive: RegExp, negative: RegExp): number {
  const n = parseNumber(raw);
  if (Number.isNaN(n)) return NaN;
  const letters = raw.replace(/[0-9.,\-+\s]/g, '');
  if (negative.test(letters)) return -Math.abs(n);
  if (positive.test(letters)) return Math.abs(n);
  return n;
}
const dirs = {
  side: [/^(r|right)$/i, /^(l|left)$/i],
  path: [/^(io|i-o|intoout|in-to-out)$/i, /^(oi|o-i|outtoin|out-to-in)$/i],
  face: [/^(o|open)$/i, /^(c|closed|close)$/i],
  sidespin: [/^(f|fade|r|right)$/i, /^(d|draw|l|left)$/i],
} as const;
export const parseSide = (s: string) => parseDirectional(s, dirs.side[0], dirs.side[1]);
export const parsePath = (s: string) => parseDirectional(s, dirs.path[0], dirs.path[1]);
export const parseFace = (s: string) => parseDirectional(s, dirs.face[0], dirs.face[1]);
export const parseSidespin = (s: string) => parseDirectional(s, dirs.sidespin[0], dirs.sidespin[1]);

/* ---------- file columns ---------- */

export type RangeField =
  | 'club' | 'carry' | 'total' | 'side' | 'clubSpeed' | 'ballSpeed' | 'smash' | 'path' | 'face' | 'backspin' | 'sidespin' | 'launch' | 'group';
export type RangeMapping = Partial<Record<RangeField, number>>;

const SYN: Record<RangeField, string[]> = {
  club: ['club', 'club type', 'club name', 'club used', 'clubtype'],
  carry: ['carry', 'carry distance', 'carry dist', 'carry length'],
  total: ['total', 'total distance', 'total dist', 'total length'],
  side: ['side', 'offline', 'carry side', 'lateral', 'lateral distance', 'carry lateral', 'total side', 'dispersion'],
  clubSpeed: ['club speed', 'club head speed', 'clubhead speed', 'club spd', 'chs'],
  ballSpeed: ['ball speed', 'ball spd'],
  smash: ['smash', 'smash factor', 'smash fac'],
  path: ['path', 'club path', 'swing path'],
  face: ['face', 'face angle', 'club face', 'face to target', 'face angle to target'],
  backspin: ['back spin', 'backspin', 'spin', 'spin rate', 'total spin'],
  sidespin: ['side spin', 'sidespin'],
  launch: ['launch', 'launch angle', 'vla', 'launch ang'],
  group: ['group', 'tag', 'label'],
};

export function detectRangeMapping(headers: string[]): RangeMapping {
  const names = headers.map(norm);
  const out: RangeMapping = {};
  (Object.keys(SYN) as RangeField[]).forEach((f) => {
    const idx = names.findIndex((n) => SYN[f].includes(n));
    if (idx >= 0) out[f] = idx;
  });
  return out;
}

export type DistUnit = 'yards' | 'meters';
/** Sideways miss is often given in feet while carry is in yards, so it has its own unit. */
export type SideUnit = 'feet' | 'yards' | 'meters';
export type SpeedUnit = 'mph' | 'kmh';

const hint = (t: Table, i: number | undefined) => (i === undefined ? '' : `${t.headers[i] ?? ''} ${t.units?.[i] ?? ''}`.toLowerCase());

/** Units the file itself names in a header or units row; null when it does not say. */
export function detectRangeUnits(t: Table, m: RangeMapping): { dist: DistUnit | null; side: SideUnit | null; speed: SpeedUnit | null } {
  const d = [m.carry, m.total, m.side].map((i) => hint(t, i)).join(' ');
  const sdh = hint(t, m.side);
  const sp = [m.clubSpeed, m.ballSpeed].map((i) => hint(t, i)).join(' ');
  return {
    side: /\b(ft|foot|feet)\b/.test(sdh) ? 'feet' : /\b(yd|yds|yard|yards)\b/.test(sdh) ? 'yards' : /\b(m|meter|meters|metre|metres)\b/.test(sdh) ? 'meters' : null,
    dist: /\b(yd|yds|yard|yards)\b/.test(d) ? 'yards' : /\b(m|meter|meters|metre|metres)\b/.test(d) ? 'meters' : null,
    speed: /mph/.test(sp) ? 'mph' : /(km\/h|kph|kmh)/.test(sp) ? 'kmh' : null,
  };
}

export interface RangeImportResult {
  shots: RangeShot[];
  rowsRead: number;
  /** Rows skipped: unknown club, putter, or no carry */
  skipped: number;
  /** Rows whose carry is implausible for the unit chosen (a hint that the unit is wrong) */
  suspicious: number;
}

const val = (row: string[], i: number | undefined) => (i === undefined ? '' : (row[i] ?? ''));
const orNull = (n: number) => (Number.isNaN(n) ? null : n);

/** Turn table rows into shots. Nothing is guessed: a cell that is empty or not a number becomes null. */
export function rangeShotsFromTable(t: Table, m: RangeMapping, dist: DistUnit, speed: SpeedUnit, group: string, sideUnit: SideUnit = dist): RangeImportResult {
  const toM = (n: number) => (dist === 'yards' ? n * M_PER_YD : n);
  const toSideM = (n: number) => (sideUnit === 'yards' ? n * M_PER_YD : sideUnit === 'feet' ? n * M_PER_FT : n);
  const toKmh = (n: number) => (speed === 'mph' ? n * KMH_PER_MPH : n);
  const shots: RangeShot[] = [];
  let skipped = 0, suspicious = 0;
  for (const row of t.rows) {
    const club = normalizeClub(val(row, m.club));
    const carry = parseNumber(val(row, m.carry));
    if (!club || Number.isNaN(carry) || carry <= 0) { skipped++; continue; }
    const carryM = toM(carry);
    if (carryM < 8 || carryM > 400) suspicious++;
    const total = orNull(parseNumber(val(row, m.total)));
    const side = orNull(parseSide(val(row, m.side)));
    const cs = orNull(parseNumber(val(row, m.clubSpeed)));
    const bs = orNull(parseNumber(val(row, m.ballSpeed)));
    shots.push({
      club,
      group: m.group !== undefined ? val(row, m.group) || group : group,
      carryM,
      totalM: total === null ? null : toM(total),
      sideM: side === null ? null : toSideM(side),
      clubSpeedKmh: cs === null ? null : toKmh(cs),
      ballSpeedKmh: bs === null ? null : toKmh(bs),
      smash: orNull(parseNumber(val(row, m.smash))),
      pathDeg: orNull(parsePath(val(row, m.path))),
      faceDeg: orNull(parseFace(val(row, m.face))),
      backspin: orNull(parseNumber(val(row, m.backspin))),
      sidespin: orNull(parseSidespin(val(row, m.sidespin))),
      launchDeg: orNull(parseNumber(val(row, m.launch))),
      excluded: false,
    });
  }
  return { shots, rowsRead: t.rows.length, skipped, suspicious };
}

/* ---------- statistics ---------- */

const known = (xs: (number | null)[]): number[] => xs.filter((x): x is number => x !== null && !Number.isNaN(x));
export const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
/** Sample standard deviation; null with fewer than 2 values. */
export const sd = (xs: number[]): number | null => {
  if (xs.length < 2) return null;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};

/** Smash factor: the file's own value, else ball speed over club speed when both are known. */
export const smashOf = (s: RangeShot): number | null =>
  s.smash ?? (s.ballSpeedKmh !== null && s.clubSpeedKmh ? s.ballSpeedKmh / s.clubSpeedKmh : null);

export interface ClubReport {
  club: string;
  n: number;
  /** Shots set aside as mishits */
  excluded: number;
  carryMean: number;
  carryMedian: number;
  /** Long/short spread: standard deviation of carry, metres */
  carrySd: number | null;
  carryMin: number;
  carryMax: number;
  /** Left/right: average side (positive right) and its spread, metres; n is how many shots had a side value */
  sideMean: number | null;
  sideSd: number | null;
  sideN: number;
  totalMean: number | null;
  smash: number | null;
  clubSpeedKmh: number | null;
  ballSpeedKmh: number | null;
  path: number | null;
  face: number | null;
  faceToPath: number | null;
  backspin: number | null;
  sidespin: number | null;
  launch: number | null;
}

export function reportForClub(club: string, all: RangeShot[]): ClubReport | null {
  const own = all.filter((s) => s.club === club);
  const used = own.filter((s) => !s.excluded);
  if (!used.length) return null;
  const carries = used.map((s) => s.carryM);
  const sides = known(used.map((s) => s.sideM));
  const ftp = used.filter((s) => s.faceDeg !== null && s.pathDeg !== null).map((s) => (s.faceDeg as number) - (s.pathDeg as number));
  return {
    club, n: used.length, excluded: own.length - used.length,
    carryMean: mean(carries) as number, carryMedian: median(carries) as number, carrySd: sd(carries),
    carryMin: Math.min(...carries), carryMax: Math.max(...carries),
    sideMean: mean(sides), sideSd: sd(sides), sideN: sides.length,
    totalMean: mean(known(used.map((s) => s.totalM))),
    smash: mean(known(used.map(smashOf))),
    clubSpeedKmh: mean(known(used.map((s) => s.clubSpeedKmh))),
    ballSpeedKmh: mean(known(used.map((s) => s.ballSpeedKmh))),
    path: mean(known(used.map((s) => s.pathDeg))),
    face: mean(known(used.map((s) => s.faceDeg))),
    faceToPath: mean(ftp),
    backspin: mean(known(used.map((s) => s.backspin))),
    sidespin: mean(known(used.map((s) => s.sidespin))),
    launch: mean(known(used.map((s) => s.launchDeg))),
  };
}

const clubOrder = (c: string) => {
  const i = DISTANCE_CLUBS.indexOf(c);
  return i < 0 ? 99 : i;
};

export function rangeReport(shots: RangeShot[]): ClubReport[] {
  const clubs = [...new Set(shots.map((s) => s.club))].sort((a, b) => clubOrder(a) - clubOrder(b));
  return clubs.map((c) => reportForClub(c, shots)).filter((r): r is ClubReport => r !== null);
}

export interface ClubGap {
  from: string;
  to: string;
  /** Median carry of the longer club minus the shorter one, metres. Negative means the order is reversed. */
  metres: number;
}

/** Gaps between neighbouring clubs that have data, longest club first. */
export function clubGaps(report: ClubReport[]): ClubGap[] {
  const out: ClubGap[] = [];
  for (let i = 1; i < report.length; i++) {
    out.push({ from: report[i - 1].club, to: report[i].club, metres: report[i - 1].carryMedian - report[i].carryMedian });
  }
  return out;
}

/* ---------- comparing two groups ---------- */

export type CompareMetric = 'carry' | 'side' | 'smash' | 'clubSpeed' | 'path' | 'face' | 'backspin' | 'launch';
export const COMPARE_METRICS: CompareMetric[] = ['carry', 'side', 'smash', 'clubSpeed', 'path', 'face', 'backspin', 'launch'];

const metricValue = (s: RangeShot, m: CompareMetric): number | null => {
  switch (m) {
    case 'carry': return s.carryM;
    case 'side': return s.sideM;
    case 'smash': return smashOf(s);
    case 'clubSpeed': return s.clubSpeedKmh;
    case 'path': return s.pathDeg;
    case 'face': return s.faceDeg;
    case 'backspin': return s.backspin;
    case 'launch': return s.launchDeg;
  }
};

export interface CompareRow {
  metric: CompareMetric;
  a: number | null;
  b: number | null;
  /** b minus a, only when both groups have values */
  diff: number | null;
  nA: number;
  nB: number;
}

export interface Comparison {
  rows: CompareRow[];
  /** Shots per group, mishits left out */
  countA: number;
  countB: number;
  /** Too few shots to say much: under 5 in either group */
  small: boolean;
}

/** Means for two groups of shots of one club (or all clubs when `club` is null). B minus A. */
export function compareGroups(shots: RangeShot[], club: string | null, groupA: string, groupB: string): Comparison {
  const pick = (g: string) => shots.filter((s) => !s.excluded && s.group === g && (club === null || s.club === club));
  const A = pick(groupA), B = pick(groupB);
  const rows = COMPARE_METRICS.map((metric) => {
    const va = known(A.map((s) => metricValue(s, metric))), vb = known(B.map((s) => metricValue(s, metric)));
    const a = mean(va), b = mean(vb);
    return { metric, a, b, diff: a !== null && b !== null ? b - a : null, nA: va.length, nB: vb.length };
  }).filter((r) => r.nA > 0 || r.nB > 0);
  return { rows, countA: A.length, countB: B.length, small: A.length < 5 || B.length < 5 };
}

/* ---------- trends across sessions ---------- */

/** Rules of thumb for the weekly trend. A week with fewer shots than this is not shown for that number. */
export const TREND_RULES = { minShots: 3, thinBelow: 5 };

export type TrendMetric = 'path' | 'face' | 'smash' | 'carry';
export const TREND_METRICS: TrendMetric[] = ['path', 'face', 'smash', 'carry'];

export interface TrendWeek {
  /** Monday of the week, local date, YYYY-MM-DD */
  weekStart: string;
  sessions: number;
  /** Shots of this club in the week, mishits left out */
  shots: number;
  /** Mean per metric; null when fewer than TREND_RULES.minShots shots had that value */
  values: Record<TrendMetric, number | null>;
  /** How many shots each mean is built from */
  n: Record<TrendMetric, number>;
}

export interface ClubTrend {
  club: string;
  weeks: TrendWeek[];
  /** Last week with a value minus first week with a value; null with fewer than two such weeks. Not a claim about cause. */
  change: Record<TrendMetric, number | null>;
}

/** Monday of the local week of an ISO timestamp, as YYYY-MM-DD. */
export function weekStartOf(iso: string): string {
  const d = new Date(iso);
  const back = (d.getDay() + 6) % 7;
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${m.getFullYear()}-${p(m.getMonth() + 1)}-${p(m.getDate())}`;
}

const trendValue = (s: RangeShot, m: TrendMetric): number | null =>
  m === 'path' ? s.pathDeg : m === 'face' ? s.faceDeg : m === 'smash' ? smashOf(s) : s.carryM;

/**
 * Week-by-week averages per club across all range sessions. Mishits set aside are left out; missing values are
 * left out of that metric's mean (never read as zero). Only clubs with at least two weeks are returned.
 */
export function rangeTrends(sessions: { date: string; shots: RangeShot[] }[]): ClubTrend[] {
  const byClub = new Map<string, Map<string, { dates: Set<string>; shots: RangeShot[] }>>();
  sessions.forEach((ses, i) => {
    const wk = weekStartOf(ses.date);
    for (const s of ses.shots) {
      if (s.excluded) continue;
      const weeks = byClub.get(s.club) ?? new Map();
      const w = weeks.get(wk) ?? { dates: new Set<string>(), shots: [] };
      w.dates.add(String(i));
      w.shots.push(s);
      weeks.set(wk, w);
      byClub.set(s.club, weeks);
    }
  });
  const out: ClubTrend[] = [];
  for (const [club, weeks] of byClub) {
    const list: TrendWeek[] = [];
    for (const [weekStart, w] of [...weeks.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const values = {} as Record<TrendMetric, number | null>;
      const n = {} as Record<TrendMetric, number>;
      for (const m of TREND_METRICS) {
        const xs = known(w.shots.map((s) => trendValue(s, m)));
        n[m] = xs.length;
        values[m] = xs.length >= TREND_RULES.minShots ? mean(xs) : null;
      }
      if (TREND_METRICS.some((m) => values[m] !== null)) list.push({ weekStart, sessions: w.dates.size, shots: w.shots.length, values, n });
    }
    if (list.length < 2) continue;
    const change = {} as Record<TrendMetric, number | null>;
    for (const m of TREND_METRICS) {
      const have = list.filter((w) => w.values[m] !== null);
      change[m] = have.length >= 2 ? (have[have.length - 1].values[m] as number) - (have[0].values[m] as number) : null;
    }
    out.push({ club, weeks: list, change });
  }
  return out.sort((a, b) => clubOrder(a.club) - clubOrder(b.club));
}

export { isZip };

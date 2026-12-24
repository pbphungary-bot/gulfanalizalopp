/**
 * Rounds from a CSV or Excel file, for players whose club or app can export results (any country). Pure, no network.
 * Two layouts are read, with column names in English, Hungarian or German:
 *   wide: one row per round, columns date, course, then 1..18 (strokes per hole), optional par row "par" before the rounds
 *   long: one row per hole, columns date, course, hole, score (and optionally par)
 * A cell that is empty or a dash is a hole without a score: it stays missing, never zero. The player checks the preview.
 */
import { parseRoundDate } from './dateInput';
import type { ParsedRound } from './golfigoPaste';

export type RoundFileError = 'noHeader' | 'noRounds';

const key = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const DATE = ['date', 'datum', 'played', 'playedat', 'day', 'nap'];
const COURSE = ['course', 'palya', 'platz', 'golfplatz', 'club', 'golfclub', 'klub'];
const HOLE = ['hole', 'lyuk', 'loch', 'h'];
const SCORE = ['score', 'strokes', 'gross', 'brutto', 'utes', 'schlage', 'schlaege', 'result', 'eredmeny'];
const PAR = ['par'];

const num = (s: string | undefined): number | null => {
  const t = (s ?? '').trim();
  if (!/^\d{1,2}$/.test(t)) return null;
  const v = Number(t);
  return v > 0 ? v : null;
};
const dateOf = (s: string | undefined): string | null => {
  const iso = parseRoundDate((s ?? '').trim());
  if (!iso) return null;
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const holeNo = (h: string): number | null => {
  const m = /^(?:h|hole|lyuk|loch)?(\d{1,2})$/.exec(h);
  return m && +m[1] >= 1 && +m[1] <= 18 ? +m[1] : null;
};

function finish(label: string, date: string, courseName: string, gross: (number | null)[], pars: (number | null)[]): ParsedRound {
  const holes = (gross.length > 9 ? 18 : 9) as 9 | 18;
  const g = Array.from({ length: holes }, (_, i) => gross[i] ?? null);
  const p = Array.from({ length: holes }, (_, i) => pars[i] ?? null);
  return { label, date, courseName, holes, gross: g, pars: p, si: g.map(() => null), warnings: g.some((v) => v === null) ? ['missing'] : [] };
}

export function roundsFromGrid(grid: string[][]): { rounds: ParsedRound[] } | { error: RoundFileError } {
  const hi = grid.findIndex((r) => {
    const k = r.map(key);
    return k.some((x) => DATE.includes(x)) && k.some((x) => COURSE.includes(x));
  });
  if (hi < 0) return { error: 'noHeader' };
  const head = grid[hi].map(key);
  const dCol = head.findIndex((h) => DATE.includes(h));
  const cCol = head.findIndex((h) => COURSE.includes(h));
  const rows = grid.slice(hi + 1).filter((r) => r.some((x) => (x ?? '').trim() !== ''));
  const out: ParsedRound[] = [];

  const holeCols = head.map((h, i) => ({ n: holeNo(h), i })).filter((x): x is { n: number; i: number } => x.n !== null && x.i !== dCol && x.i !== cCol);
  const longHole = head.findIndex((h) => HOLE.includes(h));
  const longScore = head.findIndex((h) => SCORE.includes(h));

  if (longHole >= 0 && longScore >= 0) {
    const parCol = head.findIndex((h) => PAR.includes(h));
    const groups = new Map<string, { date: string; course: string; gross: (number | null)[]; pars: (number | null)[] }>();
    for (const r of rows) {
      const date = dateOf(r[dCol]);
      const course = (r[cCol] ?? '').trim();
      const h = num(r[longHole]);
      if (!date || !course || !h || h > 18) continue;
      const k = `${date}|${course}`;
      const g = groups.get(k) ?? { date, course, gross: [], pars: [] };
      g.gross[h - 1] = num(r[longScore]);
      if (parCol >= 0) g.pars[h - 1] = num(r[parCol]);
      groups.set(k, g);
    }
    let i = 0;
    for (const g of groups.values()) {
      const len = g.gross.length;
      if (len !== 9 && len !== 18) continue; // a round must have a score cell for 9 or 18 holes
      i++;
      out.push(finish(`#${i}`, g.date, g.course, Array.from({ length: len }, (_, k) => g.gross[k] ?? null), Array.from({ length: len }, (_, k) => g.pars[k] ?? null)));
    }
  } else if (holeCols.length === 9 || holeCols.length === 18) {
    holeCols.sort((a, b) => a.n - b.n);
    let pars: (number | null)[] = holeCols.map(() => null);
    let i = 0;
    for (const r of rows) {
      if (PAR.includes(key(r[dCol] ?? '')) || PAR.includes(key(r[cCol] ?? ''))) { pars = holeCols.map(({ i: c }) => num(r[c])); continue; }
      const date = dateOf(r[dCol]);
      const course = (r[cCol] ?? '').trim();
      if (!date || !course) continue;
      i++;
      out.push(finish(`#${i}`, date, course, holeCols.map(({ i: c }) => num(r[c])), pars));
    }
  }
  return out.length ? { rounds: out } : { error: 'noRounds' };
}

/** A filled-in example, long and easy to copy from. */
export function roundTemplateCsv(): string {
  const rows = ['date,course,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18', 'par,,4,4,5,3,4,4,3,5,4,4,4,5,3,4,4,3,5,4'];
  rows.push('2026-05-10,Example Golf Club,5,4,6,3,5,4,4,6,5,4,5,6,3,5,4,3,6,5');
  return rows.join('\n') + '\n';
}

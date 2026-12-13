import { parseNumber } from './importer';
import type { TeeColor } from './courses';

/**
 * Course from a CSV or Excel table. Layout:
 *   hole,par,si,white,yellow,red      <- tee columns are named by colour
 *   1,4,7,350,330,290                 <- one row per hole, lengths in one unit for the whole file
 *   ...
 *   CR_MEN,,,72.1,70.4,68.0           <- optional rating rows under the tee columns
 *   SR_MEN,,,135,130,125
 *   CR_WOMEN / SR_WOMEN               <- optional
 * The result only fills the course form: the player checks it, and validateCourse still runs on save.
 */
export interface ImportedTee {
  color: TeeColor;
  /** One per hole in the file's own unit; null where the cell was empty */
  lengths: (number | null)[];
  men: { cr: number | null; sr: number | null };
  women: { cr: number | null; sr: number | null };
}
export interface ImportedCourse {
  holes: { par: number | null; si: number | null }[];
  tees: ImportedTee[];
}
export type CourseImportError = 'noHeader' | 'columns' | 'holeCount' | 'noTees';

const COLORS: Record<string, TeeColor> = {
  black: 'black', fekete: 'black', white: 'white', feher: 'white', yellow: 'yellow', sarga: 'yellow', blue: 'blue', kek: 'blue',
  red: 'red', piros: 'red', green: 'green', zold: 'green', orange: 'orange', narancs: 'orange', gold: 'gold', arany: 'gold',
};
const key = (s: string) => s.toLowerCase().replace(/[(\[][^)\]]*[)\]]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

export function courseFromGrid(grid: string[][]): { course: ImportedCourse } | { error: CourseImportError } {
  const hi = grid.findIndex((r) => ['hole', 'lyuk'].includes(key(r[0] ?? '')));
  if (hi < 0) return { error: 'noHeader' };
  const head = grid[hi].map(key);
  const parCol = head.findIndex((h) => h === 'par');
  const siCol = head.findIndex((h) => ['si', 'strokeindex', 'index', 'hcp', 'handicap', 'sz', 'szintido'].includes(h));
  if (parCol < 0 || siCol < 0) return { error: 'columns' };
  const teeCols = head.map((h, i) => ({ h, i })).filter(({ h, i }) => i > 0 && i !== parCol && i !== siCol && h !== '');
  if (!teeCols.length) return { error: 'noTees' };
  const n = (s: string | undefined) => { const v = parseNumber(s ?? ''); return Number.isNaN(v) ? null : v; };

  const holeRows: { no: number; row: string[] }[] = [];
  const tees: ImportedTee[] = teeCols.map(({ h }) => ({ color: COLORS[h] ?? 'other', lengths: [], men: { cr: null, sr: null }, women: { cr: null, sr: null } }));
  for (const row of grid.slice(hi + 1)) {
    const first = key(row[0] ?? '');
    if (/^\d+$/.test(first)) { holeRows.push({ no: Number(first), row }); continue; }
    const m = /^(cr|sr)(men|women|ferfi|noi)$/.exec(first);
    if (!m) continue;
    const g = m[2] === 'men' || m[2] === 'ferfi' ? 'men' : 'women';
    teeCols.forEach(({ i }, t) => { tees[t][g][m[1] as 'cr' | 'sr'] = n(row[i]); });
  }
  holeRows.sort((a, b) => a.no - b.no);
  if (holeRows.length !== 9 && holeRows.length !== 18) return { error: 'holeCount' };
  const holes = holeRows.map(({ row }) => ({ par: n(row[parCol]), si: n(row[siCol]) }));
  teeCols.forEach(({ i }, t) => { tees[t].lengths = holeRows.map(({ row }) => n(row[i])); });
  return { course: { holes, tees } };
}

/** A row of numbers typed in one go: "4 4 3 5 4" or "4,4,3,5" or, for single digits, "44354". Null unless exactly `count` numbers. */
export function parseRow(text: string, count: number): number[] | null {
  const t = text.trim();
  if (!t) return null;
  const parts = /^\d+$/.test(t) && t.length === count ? t.split('') : t.split(/[\s,;]+/).filter(Boolean);
  const nums = parts.map((p) => parseNumber(p));
  return nums.length === count && nums.every((x) => !Number.isNaN(x)) ? nums : null;
}

/** A filled-in example to start from (or to give to an assistant together with a photo of a scorecard). */
export function courseTemplateCsv(): string {
  const si = [7, 13, 3, 15, 1, 11, 17, 5, 9, 8, 14, 4, 16, 2, 12, 18, 6, 10];
  const par = [4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 4, 5, 3, 4, 4, 3, 5, 4];
  const rows = ['hole,par,si,white,yellow,red'];
  par.forEach((p, i) => rows.push(`${i + 1},${p},${si[i]},${p === 3 ? 160 : p === 5 ? 500 : 350},${p === 3 ? 145 : p === 5 ? 470 : 330},${p === 3 ? 120 : p === 5 ? 420 : 290}`));
  rows.push('CR_MEN,,,72.1,70.4,68.0', 'SR_MEN,,,135,130,125', 'CR_WOMEN,,,,,72.0', 'SR_WOMEN,,,,,128');
  return rows.join('\r\n') + '\r\n';
}

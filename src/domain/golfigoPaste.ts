/**
 * Reads scorecards copied from the Golfigo results page (the page the federation's players see in a browser) and pasted as text.
 * Pure, no network, no login: the player copies the text on the page and pastes it into the app. The page layout was taken from a
 * screenshot the owner sent, not from the raw page text, so the reader works on tokens (any mix of spaces, tabs and line breaks
 * between cells) and the player always checks the result before anything is saved. Nothing is guessed: a missing score stays
 * missing, and a round whose printed totals do not match its scores is flagged.
 */
export interface ParsedRound {
  /** "R2" */
  label: string;
  /** YYYY-MM-DD */
  date: string;
  courseName: string;
  holes: 9 | 18;
  /** Per hole, null when the page shows no number (a dash, or a gap). */
  gross: (number | null)[];
  pars: (number | null)[];
  si: (number | null)[];
  /** Warning keys: 'sums' (printed totals differ from the scores), 'missing' (some holes have no score). */
  warnings: ('sums' | 'missing')[];
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ROW: Record<string, 'par' | 'si' | 'gross' | 'net' | 'score'> = {
  par: 'par', si: 'si', brutto: 'gross', gross: 'gross', netto: 'net', net: 'net', score: 'score',
};
const isNum = (t: string) => /^\d{1,3}$/.test(t);
const isDash = (t: string) => /^[-\u2013\u2014]$/.test(t);

type Rows = Partial<Record<'par' | 'si' | 'gross' | 'net' | 'score', { holes: (number | null)[]; totals: number[] }>>;

function readBlock(text: string): { front: Rows; back: Rows } {
  const tokens = text.replace(/\u00a0/g, ' ').split(/\s+/).filter(Boolean);
  const out = { front: {} as Rows, back: {} as Rows };
  let nine: 'front' | 'back' | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === '#') {
      let j = i + 1;
      const first = isNum(tokens[j] ?? '') ? Number(tokens[j]) : 0;
      while (j < tokens.length && isNum(tokens[j])) j++;
      nine = first >= 10 ? 'back' : first >= 1 ? 'front' : nine;
      i = j - 1;
      continue;
    }
    const kind = ROW[fold(tok)];
    if (!kind || !nine) continue;
    const vals: (number | null)[] = [];
    let j = i + 1;
    for (; j < tokens.length; j++) {
      const x = tokens[j];
      if (x === '#' || ROW[fold(x)]) break;
      if (isNum(x)) vals.push(Number(x));
      else if (isDash(x)) vals.push(null);
      // other tokens (the slash marker row, the words Out and In) carry no hole value
    }
    out[nine][kind] = { holes: vals.slice(0, 9), totals: vals.slice(9).filter((v): v is number => v !== null) };
    i = j - 1;
  }
  return out;
}


/**
 * Some pages paste the second nine without row names: a header line "10 11 ... 18 In Σ", then bare number rows in the
 * page's fixed order (par, stroke index, [marker row with slashes], Nettó, Bruttó, Score). Returns the text before that
 * header and the rows read from after it, or null when the text has no such header or fewer than five number rows.
 */
function splitUnlabeledBack(body: string): { front: string; back: Rows } | null {
  const head = /^[ \t]*10[ \t]+11[ \t]+12[ \t]+13[ \t]+14[ \t]+15[ \t]+16[ \t]+17[ \t]+18\b[^\n]*$/m.exec(body);
  if (!head) return null;
  const rows: { holes: (number | null)[]; totals: number[] }[] = [];
  for (const line of body.slice(head.index + head[0].length).split('\n')) {
    const toks = line.replace(/\u00a0/g, ' ').split(/\s+/).filter(Boolean);
    if (!toks.length) continue;
    if (toks.some((x) => !isNum(x) && !isDash(x) && x !== '/')) break; // the colour legend or other text ends the table
    const vals: (number | null)[] = [];
    for (const x of toks) { if (isNum(x)) vals.push(Number(x)); else if (isDash(x)) vals.push(null); }
    if (!vals.length) continue; // the slash marker row
    rows.push({ holes: vals.slice(0, 9), totals: vals.slice(9).filter((v): v is number => v !== null) });
  }
  if (rows.length < 5 || rows.some((r) => r.holes.length < 9)) return null;
  const [par, si, net, gross, score] = rows;
  return { front: body.slice(0, head.index), back: { par, si, net, gross, score } };
}

const sum = (xs: (number | null)[]) => xs.reduce<number>((a, v) => a + (v ?? 0), 0);

/** Every round found in the pasted text, in the order they appear. An empty list means nothing could be read. */
export function parseGolfigoPaste(raw: string): ParsedRound[] {
  const text = raw.replace(/\r/g, '');
  const header = /R\s?(\d+)\s*\(\s*(\d{4})\.(\d{1,2})\.(\d{1,2})\.?\s*\)[ \t]*([^\n\t]*)/g;
  const marks: { at: number; end: number; label: string; date: string; course: string }[] = [];
  for (let m = header.exec(text); m; m = header.exec(text)) {
    // the course name runs to the end of the line, or to the table's first '#' when the whole page was pasted as one line
    const restStart = m.index + m[0].length - m[5].length;
    const cut = m[5].search(/(^|\s)#(\s|$)/);
    const course = (cut >= 0 ? m[5].slice(0, cut) : m[5]).trim();
    marks.push({ at: m.index, end: cut >= 0 ? restStart + cut : m.index + m[0].length, label: `R${m[1]}`, date: `${m[2]}-${m[3].padStart(2, '0')}-${m[4].padStart(2, '0')}`, course });
  }
  // an expanded card is titled "2026.09.24. Course" with no R number: its table belongs to that title, not to the round before it
  const card = /(\d{4})\.(\d{1,2})\.(\d{1,2})\.[ \t]+([^\n\t#]+)/g;
  for (let m = card.exec(text); m; m = card.exec(text)) {
    if (marks.some((k) => m!.index >= k.at && m!.index < k.end)) continue; // the date inside an 'R1 (date) course' header
    marks.push({ at: m.index, end: m.index + m[0].length, label: '#', date: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, course: m[4].trim() });
  }
  marks.sort((a, b) => a.at - b.at);
  const rounds: ParsedRound[] = [];
  marks.forEach((mk, i) => {
    const body = text.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : text.length);
    let { front, back } = readBlock(body);
    if (!back.score) {
      const un = splitUnlabeledBack(body);
      if (un) { front = readBlock(un.front).front; back = un.back; }
    }
    // Golfigo's 'Bruttó' and 'Nettó' rows are Stableford points; the strokes are always in the 'Score' row, so only that row is read.
    const pick = (r: Rows) => r.score;
    const f = pick(front);
    if (!f || f.holes.length < 9) return;
    const b = pick(back);
    const full = !!b && b.holes.length >= 9;
    const holes: 9 | 18 = full ? 18 : 9;
    const take = (kind: 'par' | 'si' | 'gross'): (number | null)[] => {
      const fr = (kind === 'gross' ? pick(front) : front[kind])?.holes ?? [];
      const bk = full ? (kind === 'gross' ? pick(back) : back[kind])?.holes ?? [] : [];
      const pad = (xs: (number | null)[]) => Array.from({ length: 9 }, (_, k) => xs[k] ?? null);
      return full ? [...pad(fr), ...pad(bk)] : pad(fr);
    };
    const gross = take('gross');
    const warnings: ParsedRound['warnings'] = [];
    if (gross.some((v) => v === null)) warnings.push('missing');
    // the page prints Out, In and the total: they must equal the scores read
    const fTot = f.totals[0];
    const bTot = b?.totals[0];
    const all = b?.totals[1];
    if ((fTot !== undefined && fTot !== sum(gross.slice(0, 9))) || (full && bTot !== undefined && bTot !== sum(gross.slice(9))) || (full && all !== undefined && all !== sum(gross))) {
      warnings.push('sums');
    }
    rounds.push({ label: mk.label, date: mk.date, courseName: mk.course, holes, gross, pars: take('par'), si: take('si'), warnings });
  });
  return rounds;
}

/** Same course by name, ignoring accents, case and punctuation; the page name may be longer or shorter than ours. */
export function sameCourseName(a: string, b: string): boolean {
  const n = (s: string) => fold(s).replace(/[^a-z0-9]/g, '');
  const x = n(a), y = n(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
}

/** Where the in-app login window may go: the federation's Golfigo site, plus Cloudflare's own check that the site shows. */
export function isGolfigoUrl(url: string): boolean {
  if (url === 'about:blank') return true;
  const m = /^https:\/\/([^/:?#]+)/i.exec(url);
  if (!m) return false;
  const h = m[1].toLowerCase();
  return h === 'golfigo.com' || h.endsWith('.golfigo.com') || h === 'challenges.cloudflare.com';
}
export const GOLFIGO_HOME = 'https://mastergoodmgsz.golfigo.com/hu/';

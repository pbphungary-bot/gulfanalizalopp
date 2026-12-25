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
  /** Set when the competition's name says it is played as a team (Scramble, Best Ball ...): its scores are not the player's own. */
  teamFormat?: string;
  /** The competition's name as the page lists it, when it could be found. */
  competition?: string;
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
    // The first full row of each kind in a table wins: the colour legend ("Par", "Birdie") and the statistics below the card
    // ("Score", "PAR 3") use the same words as row names and must never replace the real rows.
    if (vals.length >= 9 && !out[nine][kind]) out[nine][kind] = { holes: vals.slice(0, 9), totals: vals.slice(9).filter((v): v is number => v !== null) };
    i = j - 1;
  }
  return out;
}



/** Words in a competition's name that mean the score is the team's, not the player's own. */
const TEAM_WORDS = /scramble|best[\s-]?ball|four[\s-]?ball|foursomes?|greensome|texas|alternate[\s-]shot/i;

/** The team format named in `name`, as written on the page ("Scramble", "Best Ball"), or undefined. */
export function teamFormatOf(name: string): string | undefined {
  const m = TEAM_WORDS.exec(name);
  return m ? m[0].replace(/\s+/g, ' ') : undefined;
}

/**
 * The competition's name for an expanded card. The page lists every competition as three lines, "Name / 2026.09.24. /
 * Course"; the card's title repeats the date and course. So the name is the line above a standalone date line that has the
 * card's date and is followed by the card's course, wherever that is on the page (an expanded card can sit far below its
 * header). When several match, the closest one above the card wins.
 */
function competitionFor(text: string, at: number, date: string, course: string): string {
  const lines = text.split('\n');
  let pos = 0;
  let best = '';
  let bestAbove = false;
  for (let k = 1; k < lines.length - 1; k++) {
    pos += lines[k - 1].length + 1; // start offset of line k
    const m = /^\s*(\d{4})\.(\d{1,2})\.(\d{1,2})\.\s*$/.exec(lines[k]);
    if (!m || `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` !== date) continue;
    let n = k + 1;
    while (n < lines.length && !lines[n].trim()) n++;
    if (n >= lines.length || !sameCourseName(lines[n], course)) continue;
    let q = k - 1;
    while (q >= 0 && !lines[q].trim()) q--;
    if (q < 0) continue;
    const above = pos <= at;
    if (above) { best = lines[q].trim(); bestAbove = true; } // the closest one above the card
    else if (!bestAbove && !best) best = lines[q].trim(); // otherwise the first one below it
  }
  return best;
}

const sum = (xs: (number | null)[]) => xs.reduce<number>((a, v) => a + (v ?? 0), 0);

/**
 * Some pages give the second nine without row names: a header "10 11 ... 18 In Σ", then bare numbers in the page's fixed
 * order: par (9 + Σ's 2 totals), stroke index (9), Nettó (9 + 2), Bruttó (9 + 2), Score (9 + 2). Line breaks differ between
 * copy-paste and the in-app page reader (a cell can sit on its own line), so the numbers are counted, not split by line.
 * Returns the text before that header and the rows read, or null when the header is missing or the numbers do not fit
 * (53 values, pars of 3-6 that add up to the printed par total).
 */
function splitUnlabeledBack(body: string): { front: string; back: Rows } | null {
  const head = /(^|\s)10\s+11\s+12\s+13\s+14\s+15\s+16\s+17\s+18(?=\s|$)/.exec(body);
  if (!head) return null;
  const toks = body.slice(head.index + head[0].length).replace(/\u00a0/g, ' ').split(/\s+/).filter(Boolean);
  const vals: (number | null)[] = [];
  for (const x of toks) {
    if (isNum(x)) vals.push(Number(x));
    else if (isDash(x)) vals.push(null);
    else if (x === '/') continue; // the marker row carries no value
    else if (vals.length === 0) continue; // header words: In, Σ
    else break; // the colour legend or other text ends the table
  }
  if (vals.length !== 53) return null;
  const row = (at: number, totals: boolean) => ({
    holes: vals.slice(at, at + 9),
    totals: totals ? vals.slice(at + 9, at + 11).filter((v): v is number => v !== null) : [],
  });
  const par = row(0, true);
  if (par.holes.some((v) => v === null || v < 3 || v > 6) || (par.totals[0] !== undefined && par.totals[0] !== sum(par.holes))) return null;
  return { front: body.slice(0, head.index), back: { par, si: row(11, false), net: row(20, true), gross: row(31, true), score: row(42, true) } };
}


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
    const competition = competitionFor(text, mk.at, mk.date, mk.course);
    const teamFormat = teamFormatOf(`${competition} ${mk.course}`);
    rounds.push({ label: mk.label, date: mk.date, courseName: mk.course, holes, gross, pars: take('par'), si: take('si'), warnings, ...(competition ? { competition } : {}), ...(teamFormat ? { teamFormat } : {}) });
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

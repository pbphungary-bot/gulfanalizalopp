import type { Round, Shot } from './types';

/**
 * One round as CSV, for a spreadsheet or another tool. One row per shot; a hole without shots gets one row with the
 * hole score only. Distances are in metres (as stored), the header says so. A missing value is an empty cell, never 0.
 * Comma separated, decimal point, UTF-8 with a byte-order mark so accents survive in Excel.
 */
export const ROUND_CSV_HEADER = [
  'course', 'date', 'hole', 'par', 'hole_strokes', 'shot_no', 'club', 'start_lie', 'start_dist_m',
  'end_lie', 'end_dist_m', 'penalty', 'miss_dir', 'offline_m', 'shot_type',
] as const;

/** Quote a text cell when needed, and defuse cells a spreadsheet would run as a formula. */
export function csvText(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
const num = (n: number | null | undefined): string => (n === null || n === undefined || Number.isNaN(n) ? '' : String(Math.round(n * 100) / 100));

export function roundToCsv(args: {
  round: Round;
  shots: Shot[];
  scores: Record<number, number>;
  /** Par of a hole when known (course data), else the par stored with its shots */
  parOf?: (hole: number) => number | null;
}): string {
  const { round, shots, scores, parOf } = args;
  const lines: string[] = [ROUND_CSV_HEADER.join(',')];
  const date = round.playedAt.slice(0, 10);
  for (let h = 1; h <= round.holes; h++) {
    const hs = shots.filter((s) => s.hole === h).sort((a, b) => a.shotNo - b.shotNo);
    const par = parOf?.(h) ?? hs[0]?.par ?? null;
    const strokes = scores[h] ?? (hs.length && hs[hs.length - 1].endLie === 'holed' ? hs.length + hs.reduce((a, s) => a + s.penalty, 0) : null);
    if (hs.length === 0 && strokes === null) continue; // nothing recorded for this hole
    const head = [csvText(round.course), date, String(h), num(par), num(strokes)];
    if (hs.length === 0) {
      lines.push([...head, '', '', '', '', '', '', '', '', ''].join(','));
      continue;
    }
    for (const s of hs) {
      lines.push([
        ...head, String(s.shotNo), csvText(s.club), s.startLie, num(s.startDist), s.endLie, num(s.endDist),
        String(s.penalty), s.missDir ?? '', num(s.offline), s.kind ?? '',
      ].join(','));
    }
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

import { DISTANCE_CLUBS, type ClubDistance } from './clubs';
import { latestByClub, SUGGEST_RULES } from './clubSuggest';
import type { ClubReport } from './range';

/**
 * One line per club with the player's own numbers. The carry shown is the median of range shots when there are
 * at least 5 of them, else the latest saved distance, else the median of the few range shots (marked as few).
 * Mishits set aside are not counted. Nothing is invented for a club without data: it is simply not listed.
 */
export interface ClubNumbers {
  club: string;
  carryM: number;
  source: 'range' | 'distances' | 'few';
  /** Range shots behind the range figures (0 when the club has none) */
  n: number;
  carrySd: number | null;
  smash: number | null;
  /** Latest saved distance, when there is one, even if the range figure is shown */
  savedCarryM: number | null;
  savedAt: string | null;
}

export function clubNumbers(range: ClubReport[], distances: ClubDistance[]): ClubNumbers[] {
  const saved = latestByClub(distances);
  const out: ClubNumbers[] = [];
  for (const club of DISTANCE_CLUBS) {
    const r = range.find((x) => x.club === club) ?? null;
    const s = saved.get(club) ?? null;
    if (!r && !s) continue;
    const enough = !!r && r.n >= SUGGEST_RULES.minRangeShots;
    const source: ClubNumbers['source'] = enough ? 'range' : s ? 'distances' : 'few';
    out.push({
      club,
      carryM: enough || (!s && r) ? (r as ClubReport).carryMedian : (s as ClubDistance).carry,
      source,
      n: r?.n ?? 0,
      carrySd: r?.carrySd ?? null,
      smash: r?.smash ?? null,
      savedCarryM: s ? s.carry : null,
      savedAt: s ? s.recordedAt : null,
    });
  }
  return out;
}

/** "2026-12-13", "2026.12.13" or "13.12.2026" -> an ISO timestamp at local noon; null when it is not a real date. */
export function parseDateInput(text: string): string | null {
  const t = text.trim().replace(/\.$/, '');
  let y: number, m: number, d: number;
  let r = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(t);
  if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/.exec(t))) { d = +r[1]; m = +r[2]; y = +r[3]; }
  else return null;
  const date = new Date(y, m - 1, d, 12, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date.toISOString();
}

/** A stored ISO timestamp as the YYYY-MM-DD the player typed (local date). */
export function toDateInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Typed date for a round played earlier. Accepts 2026-10-18, 2026.10.18. (the federation's style) and 18.10.2026.
 * Returns an ISO timestamp at midday local time, so the calendar day does not shift with the time zone, or null when the text
 * is not a real date or lies in the future. Pure.
 */
export function parseRoundDate(text: string, now: Date = new Date()): string | null {
  const s = text.trim().replace(/\.$/, '');
  let y: number, m: number, d: number;
  let r = /^(\d{4})[-./\s]+(\d{1,2})[-./\s]+(\d{1,2})$/.exec(s);
  if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = /^(\d{1,2})[-./\s]+(\d{1,2})[-./\s]+(\d{4})$/.exec(s))) { d = +r[1]; m = +r[2]; y = +r[3]; }
  else return null;
  if (y < 1990 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const when = new Date(y, m - 1, d, 12, 0, 0);
  if (when.getFullYear() !== y || when.getMonth() !== m - 1 || when.getDate() !== d) return null; // 31 Feb and the like
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  if (when.getTime() > endOfToday.getTime()) return null;
  return when.toISOString();
}

/** Today as 2026-10-18, the default in the date field. */
export const todayText = (now: Date = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

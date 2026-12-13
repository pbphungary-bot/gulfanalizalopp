import type { ClubDistance } from './clubs';
import type { ClubReport } from './range';
import type { Lie } from './types';

/**
 * Suggest a club for a shot from the player's own carry numbers. An estimate only: it ignores wind, elevation and lie.
 * Nothing is suggested when there is no data close enough to the distance.
 */
export interface CarryRef {
  club: string;
  /** Carry in metres */
  carryM: number;
  source: 'range' | 'distances';
}

export const SUGGEST_RULES = {
  /** Range shots of a club needed before its median carry is used */
  minRangeShots: 5,
  /** A suggestion must be within this share of the distance (but at least minGapM) to be offered */
  maxShare: 0.12,
  minGapM: 8,
};

/** The newest saved distance per club. */
export function latestByClub(distances: ClubDistance[]): Map<string, ClubDistance> {
  const latest = new Map<string, ClubDistance>();
  for (const d of distances) {
    const cur = latest.get(d.club);
    if (!cur || d.recordedAt > cur.recordedAt || (d.recordedAt === cur.recordedAt && d.id > cur.id)) latest.set(d.club, d);
  }
  return latest;
}

/** Median carry from range sessions (at least 5 shots), else the latest saved club distance. */
export function buildCarryTable(range: ClubReport[], distances: ClubDistance[]): CarryRef[] {
  const out = new Map<string, CarryRef>();
  for (const r of range) if (r.n >= SUGGEST_RULES.minRangeShots) out.set(r.club, { club: r.club, carryM: r.carryMedian, source: 'range' });
  const latest = latestByClub(distances);
  for (const [club, d] of latest) if (!out.has(club) && d.carry > 0) out.set(club, { club, carryM: d.carry, source: 'distances' });
  return [...out.values()];
}

export function suggestClub(distM: number, table: CarryRef[], ctx: { lie: Lie; par?: number | null }): CarryRef | null {
  if (!table.length || Number.isNaN(distM) || distM <= 0) return null;
  if (ctx.lie === 'green' || ctx.lie === 'holed') return null;          // the putter is chosen elsewhere
  if (ctx.lie === 'tee' && (ctx.par ?? 4) >= 4) return null;            // keep the driver default off the tee
  let best: CarryRef | null = null;
  for (const c of table) {
    const gap = Math.abs(c.carryM - distM);
    if (!best || gap < Math.abs(best.carryM - distM) || (gap === Math.abs(best.carryM - distM) && c.carryM > best.carryM)) best = c;
  }
  if (!best) return null;
  const limit = Math.max(SUGGEST_RULES.minGapM, SUGGEST_RULES.maxShare * distM);
  return Math.abs(best.carryM - distM) <= limit ? best : null;
}

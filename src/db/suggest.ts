import { buildCarryTable, CarryRef } from '../domain/clubSuggest';
import { rangeReport } from '../domain/range';
import { listClubDistances } from './clubs';
import { allRangeShots } from './range';

/** The player's own carry per club (range medians, else saved club distances), for club suggestions. */
export async function carryTable(): Promise<CarryRef[]> {
  const [shots, distances] = await Promise.all([allRangeShots(), listClubDistances()]);
  return buildCarryTable(rangeReport(shots), distances);
}

import { summarizeGir, summarizeGreens, summarizeTee } from '../domain/greens';
import { rangeReport } from '../domain/range';
import { findSignals, Signal } from '../domain/signals';
import type { Profile } from '../domain/types';
import { allRangeShots } from './range';
import { shotsByRound } from './index';

/** What the player's last 10 rounds and all range sessions say. The same numbers My Game shows. */
export async function loadSignals(profile: Profile): Promise<Signal[]> {
  const [rounds, rangeShots] = await Promise.all([shotsByRound(10), allRangeShots()]);
  const shots = rounds.flatMap((r) => r.shots);
  return findSignals({
    profile, tee: summarizeTee(shots), gir: summarizeGir(shots), greens: summarizeGreens(shots), range: rangeReport(rangeShots),
  });
}

/** How a hole score compares with par. Pure logic, used for scorecard colour and shape. */
export type ScoreKind = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double';

/** Null when the hole's par is not known: no colour is guessed. */
export function scoreKind(strokes: number, par: number | null | undefined): ScoreKind | null {
  if (!par) return null;
  const d = strokes - par;
  return d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : 'double';
}

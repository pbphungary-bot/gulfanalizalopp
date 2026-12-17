import { muscleWikiUrl } from './contact';

/**
 * Exact MuscleWiki page names per gym exercise id (the part after /exercise/ in a MuscleWiki address, for example
 * "barbell-deadlift" in https://musclewiki.com/exercise/barbell-deadlift?model=m).
 * UNCONFIRMED: these names follow MuscleWiki's pattern but were guessed (the site blocks automated reading), so a few may not open.
 * The owner checks them from docs/MUSCLEWIKI_LINKS.md; wrong ones are removed or corrected. Exercises without an entry fall back to a search link.
 */
export const MUSCLEWIKI_SLUGS: Record<string, string> = {
  'goblet-squat': 'dumbbell-goblet-squat',
  'bw-squat': 'bodyweight-squat',
  'trap-bar-deadlift': 'trap-bar-deadlift',
  'db-rdl': 'dumbbell-romanian-deadlift',
  'band-good-morning': 'band-good-morning',
  'cable-pull-through': 'cable-pull-through',
  'hip-thrust': 'barbell-hip-thrust',
  'glute-bridge': 'bodyweight-glute-bridge',
  'split-squat': 'dumbbell-split-squat',
  'reverse-lunge': 'dumbbell-reverse-lunge',
  'bulgarian-split-squat': 'dumbbell-bulgarian-split-squat',
  'lateral-lunge': 'dumbbell-lateral-lunge',
  'step-up': 'dumbbell-step-up',
  'cable-row': 'cable-seated-row',
  'lat-pulldown': 'cable-lat-pulldown',
  'inverted-row': 'bodyweight-inverted-row',
  'push-up': 'bodyweight-push-up',
  'landmine-press': 'landmine-press',
  'band-pull-apart': 'band-pull-apart',
  'band-face-pull': 'band-face-pull',
  'suitcase-carry': 'dumbbell-suitcase-carry',
  'farmer-carry': 'dumbbell-farmers-walk',
  'bird-dog': 'bodyweight-bird-dog',
  'dead-bug': 'bodyweight-dead-bug',
  'side-plank': 'bodyweight-side-plank',
  'hollow-hold': 'bodyweight-hollow-hold',
  'ab-wheel': 'ab-wheel-rollout',
  'calf-raise': 'bodyweight-standing-calf-raise',
  'kb-swing': 'kettlebell-swing',
  'box-jump': 'bodyweight-box-jump',
  'mb-slam': 'medicine-ball-slam',
  'copenhagen-plank': 'bodyweight-copenhagen-plank',
  'cat-cow': 'bodyweight-cat-cow',
};

export const muscleWikiPageUrl = (slug: string) => `https://musclewiki.com/exercise/${encodeURIComponent(slug)}?model=m`;

/** The exact page when confirmed, otherwise a search for the English name. */
export function muscleWikiLink(id: string, nameEn: string, slugs: Record<string, string> = MUSCLEWIKI_SLUGS): string {
  const slug = slugs[id];
  return slug ? muscleWikiPageUrl(slug) : muscleWikiUrl(nameEn);
}

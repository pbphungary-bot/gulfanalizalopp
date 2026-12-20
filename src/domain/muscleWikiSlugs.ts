import { muscleWikiUrl } from './contact';

/**
 * Exact MuscleWiki page names per gym exercise id (the part after /exercise/ in a MuscleWiki address, for example
 * "barbell-deadlift" in https://musclewiki.com/exercise/barbell-deadlift?model=m).
 * An id is added ONLY after the owner has sent or confirmed the real address. My first guesses were wrong
 * (side plank is "elbow-side-plank", not "bodyweight-side-plank"), so none are guessed any more. Others use the search link.
 */
export const MUSCLEWIKI_SLUGS: Record<string, string> = {
  'side-plank': 'elbow-side-plank',
  deadlift: 'barbell-deadlift',     // confirmed by the owner 2026-12-18
  rdl: 'barbell-romanian-deadlift', // confirmed by the owner 2026-12-20 (barbell version; dumbbell RDL is db-rdl, not set)
};

export const muscleWikiPageUrl = (slug: string) => `https://musclewiki.com/exercise/${encodeURIComponent(slug)}?model=m`;

/** The exact page when confirmed, otherwise a search for the English name. */
export function muscleWikiLink(id: string, nameEn: string, slugs: Record<string, string> = MUSCLEWIKI_SLUGS): string {
  const slug = slugs[id];
  return slug ? muscleWikiPageUrl(slug) : muscleWikiUrl(nameEn);
}

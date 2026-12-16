import { muscleWikiUrl } from './contact';

/**
 * Exact MuscleWiki page names per gym exercise id (the part after /exercise/ in a MuscleWiki address, for example
 * "barbell-deadlift" in https://musclewiki.com/exercise/barbell-deadlift?model=m).
 * An id is added here ONLY after the owner has opened the address and confirmed it is the right exercise
 * (candidates to check are in docs/MUSCLEWIKI_LINKS.md). Exercises without an entry fall back to a search link.
 */
export const MUSCLEWIKI_SLUGS: Record<string, string> = {};

export const muscleWikiPageUrl = (slug: string) => `https://musclewiki.com/exercise/${encodeURIComponent(slug)}?model=m`;

/** The exact page when confirmed, otherwise a search for the English name. */
export function muscleWikiLink(id: string, nameEn: string, slugs: Record<string, string> = MUSCLEWIKI_SLUGS): string {
  const slug = slugs[id];
  return slug ? muscleWikiPageUrl(slug) : muscleWikiUrl(nameEn);
}

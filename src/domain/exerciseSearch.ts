import { compareIds } from './ordering.ts'
import type { Muscle } from './exerciseVocabulary.ts'
import type { SearchableExercise } from './types.ts'

/**
 * The exercises that match a search, in display order.
 *
 * - Archived exercises never match.
 * - Case-insensitive; every whitespace-separated query word must appear somewhere in the name.
 * - With a muscle, keeps exercises whose primary muscles include it.
 * - Names starting with the full query (words joined by single spaces) come first, then the rest;
 *   each group alphabetically ignoring case, ties by id, so input order never matters.
 */
export function searchExercises<T extends SearchableExercise>(
  exercises: readonly T[],
  query: string,
  muscle: Muscle | null,
): T[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word !== '')
  const fullQuery = words.join(' ')
  const matches = exercises.filter(
    (e) =>
      e.archivedAt === null &&
      (muscle === null || e.primaryMuscles.includes(muscle)) &&
      words.every((word) => e.name.toLowerCase().includes(word)),
  )
  const startsWithQuery = (e: T) => fullQuery !== '' && e.name.toLowerCase().startsWith(fullQuery)
  return matches.sort(
    (a, b) =>
      Number(startsWithQuery(b)) - Number(startsWithQuery(a)) ||
      compareIds(a.name.toLowerCase(), b.name.toLowerCase()) ||
      compareIds(a.id, b.id),
  )
}

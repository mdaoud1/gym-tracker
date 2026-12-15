import type { ImportPlan } from '../domain/index.ts'

/**
 * Why an import failed; nothing was saved. `unknown-exercise`: the plan names an exercise that isn't
 * built-in or the user's own. `invalid-input`: an empty plan or a value the database refused.
 * `network`: the server couldn't be reached.
 */
export type ImportWorkoutsError = 'unknown-exercise' | 'invalid-input' | 'not-signed-in' | 'network' | 'unknown'

export type ImportWorkoutsResult =
  | { ok: true; importId: string; workoutCount: number; setCount: number }
  | { ok: false; error: ImportWorkoutsError }

/** One past import, as listed under the import steps. */
export type ImportRecord = {
  id: string
  /** The chosen file's name; null when the CSV was pasted. */
  sourceName: string | null
  /** When it was imported (UTC, ISO 8601). */
  createdAt: string
  workoutCount: number
  setCount: number
}

/** `not-found`: no such import of the user's (already undone, or someone else's). */
export type UndoImportError = 'not-found' | 'not-signed-in' | 'network' | 'unknown'

export type UndoImportResult = { ok: true } | { ok: false; error: UndoImportError }

export type ImportRepository = {
  /**
   * Saves a planned import in one step, all or nothing: one finished workout per planned date, starting
   * and ending at noon on that date in `timeZone` (IANA, e.g. `Europe/London`). `sourceName` is the
   * chosen file's name, or null when the CSV was pasted.
   */
  importWorkouts(plan: ImportPlan, sourceName: string | null, timeZone: string): Promise<ImportWorkoutsResult>
  /** The signed-in user's imports, newest first. Throws when they can't be loaded. */
  list(): Promise<ImportRecord[]>
  /**
   * Deletes an import and every workout it created, with their exercises and sets, including edits made
   * to them since. Custom exercises are kept.
   */
  undo(importId: string): Promise<UndoImportResult>
}

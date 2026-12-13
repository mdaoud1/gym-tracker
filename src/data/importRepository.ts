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

export type ImportRepository = {
  /**
   * Saves a planned import in one step, all or nothing: one finished workout per planned date, starting
   * and ending at noon on that date in `timeZone` (IANA, e.g. `Europe/London`). `sourceName` is the
   * chosen file's name, or null when the CSV was pasted.
   */
  importWorkouts(plan: ImportPlan, sourceName: string | null, timeZone: string): Promise<ImportWorkoutsResult>
}

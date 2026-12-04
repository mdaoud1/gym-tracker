import type { FinishedWorkoutRef } from '../domain/index.ts'

export type WorkoutRepository = {
  /**
   * The signed-in user's finished workouts as rotation refs (split day id, ended at), oldest first.
   * In-progress workouts are left out. Throws when they can't be loaded.
   */
  listFinished(): Promise<FinishedWorkoutRef[]>
}

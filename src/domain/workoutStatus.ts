// Whether a workout is still going.

/** True while the workout is in progress (it has no end time yet). */
export function isInProgress(workout: { endedAt: string | null }): boolean {
  return workout.endedAt === null
}

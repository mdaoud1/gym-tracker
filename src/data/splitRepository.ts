/** One exercise on a split day, with its target sets × reps. */
export type SplitDayExercise = {
  id: string
  exerciseId: string
  exerciseName: string
  /** True when the exercise has been archived (deleted custom); it stays on the split day until removed. */
  exerciseArchived: boolean
  position: number
  targetSets: number
  targetReps: number
}

/** One entry in a split's rotation, with its exercises ordered by position. */
export type SplitDay = {
  id: string
  name: string
  position: number
  exercises: SplitDayExercise[]
}

/** A named training plan: an ordered rotation of split days. At most one split is active. */
export type Split = {
  id: string
  name: string
  isActive: boolean
  days: SplitDay[]
}

/** Why a split write failed. `not-found`: missing or not the signed-in user's split. */
export type SplitWriteError = 'invalid-input' | 'not-found' | 'not-signed-in' | 'unknown'

export type SplitResult = { ok: true; split: Split } | { ok: false; error: SplitWriteError }
export type SplitWriteResult = { ok: true } | { ok: false; error: SplitWriteError }

export type SplitRepository = {
  /** The signed-in user's splits as trees: split days by position, their exercises by position. */
  list(): Promise<Split[]>
  /** Creates an empty split. The user's first split becomes active. */
  create(name: string): Promise<SplitResult>
  rename(splitId: string, name: string): Promise<SplitWriteResult>
  /** Deletes a split with its split days. Past workouts keep their data. */
  delete(splitId: string): Promise<SplitWriteResult>
  /** Makes the split the user's only active split in one step; null leaves none active. */
  setActive(splitId: string | null): Promise<SplitWriteResult>
}

/** An exercise the user can log: a built-in (shared, read-only) or one of the user's custom exercises. */
export type Exercise = {
  id: string
  name: string
  primaryMuscles: string[]
  equipment: string | null
  /** Public URL of the exercise image in the app's own Storage, if it has one. */
  imageUrl: string | null
  /** Step-by-step instructions, one step per line. */
  instructions: string | null
  isCompound: boolean
  isBuiltIn: boolean
  /** When a custom exercise was deleted (archived); null if it is active. ISO timestamp. */
  archivedAt: string | null
}

export type ExerciseRepository = {
  /** Every exercise the signed-in user can read: built-ins plus their own customs, archived included. */
  list(): Promise<Exercise[]>
}

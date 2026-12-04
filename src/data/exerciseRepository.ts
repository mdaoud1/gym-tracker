import type { CustomExerciseInput } from '../domain/index.ts'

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

/**
 * Why a custom exercise write failed. `not-found`: no such exercise, not the user's, or a built-in
 * (built-ins are read-only).
 */
export type ExerciseWriteError = 'invalid-input' | 'not-found' | 'not-signed-in' | 'unknown'

export type ExerciseWriteResult = { ok: true; exercise: Exercise } | { ok: false; error: ExerciseWriteError }

export type ExerciseRepository = {
  /** Every exercise the signed-in user can read: built-ins plus their own customs, archived included. */
  list(): Promise<Exercise[]>
  /** Adds a custom exercise owned by the signed-in user. Input is validated (and trimmed) by the domain rules. */
  createCustom(input: CustomExerciseInput): Promise<ExerciseWriteResult>
  /** Replaces one of the user's custom exercises' fields. Its image and archived state are kept. */
  updateCustom(id: string, input: CustomExerciseInput): Promise<ExerciseWriteResult>
  /**
   * Copies a built-in into a new custom exercise owned by the user: same muscles, equipment,
   * instructions, compound flag and image, named "<name> (copy)". `not-found` unless the id is a built-in.
   */
  duplicate(builtInId: string): Promise<ExerciseWriteResult>
  /** Deletes one of the user's custom exercises by archiving it: hidden from search, history kept. */
  archive(id: string): Promise<ExerciseWriteResult>
}

// Pure mapping from a free-exercise-db record to a built-in `exercises` row. No I/O.
import { uuidV5 } from './uuidV5.ts'

/** One record of free-exercise-db's `dist/exercises.json` (only the fields the seed reads). */
export type DatasetExercise = {
  id: string
  name: string
  category: string
  mechanic: string | null
  equipment: string | null
  primaryMuscles: string[]
  instructions: string[]
  images: string[]
}

/**
 * Fixed namespace for built-in exercise ids: id = UUIDv5(this namespace, dataset id).
 * Part of the backend contract: never change it, or every built-in gets a new id.
 */
export const BUILT_IN_EXERCISE_NAMESPACE = 'd4834b3e-ba38-4911-ab21-3ea65f718059'

/**
 * Hand-checked fixes to the dataset's `mechanic`, keyed by dataset id; these win over the dataset.
 * The main lifts (see the seed's spot-check list) are all `compound` in the dataset already.
 */
export const COMPOUND_OVERRIDES: Readonly<Record<string, boolean>> = {
  // Rows: multi-joint pulls the dataset marks as isolation.
  Alternating_Kettlebell_Row: true,
  Lying_Cambered_Barbell_Row: true,
  // Flyes and curls: single-joint moves the dataset marks as compound.
  Incline_Dumbbell_Flyes: false,
  'Incline_Dumbbell_Flyes_-_With_A_Twist': false,
  Decline_Dumbbell_Flyes: false,
  Drag_Curl: false,
  High_Cable_Curls: false,
}

/** Not weight × reps (timed or stretches): out of scope for v1. */
const SKIPPED_CATEGORIES = new Set(['stretching', 'cardio'])

export type BuiltInExerciseRow = {
  id: string
  owner_id: null
  name: string
  primary_muscles: string[]
  equipment: string | null
  instructions: string | null
  is_compound: boolean
  archived_at: null
}

export type BuiltInExercisePlan = {
  /** The row to upsert; the seed adds `image_url` once the image is uploaded. */
  row: BuiltInExerciseRow
  /** The one image to copy: from the dataset's `exercises/` folder to the bucket. */
  image: { sourcePath: string; storagePath: string } | null
}

function extensionOf(path: string): string {
  const match = /\.[a-z0-9]+$/i.exec(path)
  return match ? match[0].toLowerCase() : ''
}

/** The built-in's id, the same on every seed run and in every client. */
export function builtInExerciseId(datasetId: string): string {
  return uuidV5(BUILT_IN_EXERCISE_NAMESPACE, datasetId)
}

/** Maps a dataset record to the row to upsert, or null if the record is not seeded. */
export function toBuiltInExercise(
  record: DatasetExercise,
  compoundOverrides: Readonly<Record<string, boolean>>,
): BuiltInExercisePlan | null {
  if (SKIPPED_CATEGORIES.has(record.category)) return null
  const id = builtInExerciseId(record.id)
  const firstImage = record.images[0]
  return {
    row: {
      id,
      owner_id: null,
      name: record.name,
      primary_muscles: record.primaryMuscles,
      equipment: record.equipment,
      instructions: record.instructions.length > 0 ? record.instructions.join('\n') : null,
      is_compound: compoundOverrides[record.id] ?? record.mechanic === 'compound',
      archived_at: null,
    },
    image: firstImage ? { sourcePath: firstImage, storagePath: `${id}${extensionOf(firstImage)}` } : null,
  }
}

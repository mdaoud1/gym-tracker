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
 * The built-ins marked compound, by dataset id: the owner's hand-picked major lifts. Everything else built-in
 * is not compound (the dataset's `mechanic` is ignored: it marks ~480 exercises compound).
 */
export const COMPOUND_LIFTS: ReadonlySet<string> = new Set([
  // Squat and leg press
  'Barbell_Squat',
  'Barbell_Full_Squat',
  'Front_Barbell_Squat',
  'Box_Squat',
  'Hack_Squat',
  'Barbell_Hack_Squat',
  'Smith_Machine_Squat',
  'Leg_Press',
  // Bench
  'Barbell_Bench_Press_-_Medium_Grip',
  'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'Decline_Barbell_Bench_Press',
  'Close-Grip_Barbell_Bench_Press',
  'Dumbbell_Bench_Press',
  'Smith_Machine_Bench_Press',
  'Smith_Machine_Incline_Bench_Press',
  // Deadlift
  'Barbell_Deadlift',
  'Sumo_Deadlift',
  'Romanian_Deadlift',
  'Trap_Bar_Deadlift',
  'Rack_Pulls',
  'Stiff-Legged_Barbell_Deadlift',
  // Overhead press
  'Standing_Military_Press',
  'Seated_Barbell_Military_Press',
  'Dumbbell_Shoulder_Press',
  'Push_Press',
  // Rows and pulls
  'Bent_Over_Barbell_Row',
  'T-Bar_Row_with_Handle',
  'One-Arm_Dumbbell_Row',
  'Pullups',
  'Chin-Up',
  // Other
  'Parallel_Bar_Dip',
  'Barbell_Hip_Thrust',
  'Barbell_Lunge',
  'Good_Morning',
  'Power_Clean',
])

/** Owner's renames of dataset names, keyed by dataset id; these win over the dataset. */
export const NAME_OVERRIDES: Readonly<Record<string, string>> = {
  Butterfly: 'Pec Deck',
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
  compoundLifts: ReadonlySet<string>,
  nameOverrides: Readonly<Record<string, string>> = {},
): BuiltInExercisePlan | null {
  if (SKIPPED_CATEGORIES.has(record.category)) return null
  const id = builtInExerciseId(record.id)
  const firstImage = record.images[0]
  return {
    row: {
      id,
      owner_id: null,
      name: nameOverrides[record.id] ?? record.name,
      primary_muscles: record.primaryMuscles,
      equipment: record.equipment,
      instructions: record.instructions.length > 0 ? record.instructions.join('\n') : null,
      is_compound: compoundLifts.has(record.id),
      archived_at: null,
    },
    image: firstImage ? { sourcePath: firstImage, storagePath: `${id}${extensionOf(firstImage)}` } : null,
  }
}

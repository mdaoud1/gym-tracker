import type { ImportRepository } from '../importRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import { INVALID_UUID_CODE, signedInUserId } from './repositoryHelpers.ts'

// foreign_key_violation: raised by import_workouts for an exercise the caller can't use.
const UNKNOWN_EXERCISE_CODE = '23503'
// invalid_parameter_value (empty plan, unknown time zone), check_violation, numeric_value_out_of_range,
// invalid_text_representation (a malformed id or date).
const INVALID_INPUT_CODES = new Set(['22023', '23514', '22003', '22P02', '22007', '22008'])

export function createSupabaseImportRepository(client: GymSupabaseClient): ImportRepository {
  return {
    async importWorkouts(plan, sourceName, timeZone) {
      if (plan.workouts.length === 0) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const workouts = plan.workouts.map((workout) => ({
        date: workout.date,
        notes: workout.notes,
        exercises: workout.exercises.map((item) => ({
          exercise_id: item.exerciseId,
          sets: item.sets.map((set) => ({
            set_number: set.setNumber,
            weight_lb: set.weightLb,
            reps: set.reps,
            rpe: set.rpe,
            is_warmup: set.isWarmup,
          })),
        })),
      }))

      const { data, error } = await client
        .rpc('import_workouts', { source_name: sourceName as string, time_zone: timeZone, workouts })
        .single()
      if (error) {
        // supabase-js reports a fetch that never reached the server with an empty code.
        if (error.code === '') return { ok: false, error: 'network' }
        if (error.code === UNKNOWN_EXERCISE_CODE) return { ok: false, error: 'unknown-exercise' }
        return { ok: false, error: INVALID_INPUT_CODES.has(error.code) ? 'invalid-input' : 'unknown' }
      }
      return { ok: true, importId: data.import_id, workoutCount: data.workout_count, setCount: data.set_count }
    },

    async list() {
      const { data, error } = await client
        .from('imports')
        .select('id, source_name, created_at, workout_count, set_count')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
      if (error) throw new Error(`Could not load imports: ${error.message}`)
      return data.map((row) => ({
        id: row.id,
        sourceName: row.source_name,
        createdAt: row.created_at,
        workoutCount: row.workout_count,
        setCount: row.set_count,
      }))
    },

    async undo(importId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Deleting the imports row cascades to its workouts, their workout exercises and sets.
      const { data, error } = await client.from('imports').delete().eq('id', importId).select('id')
      if (error) {
        if (error.code === INVALID_UUID_CODE) return { ok: false, error: 'not-found' }
        return { ok: false, error: error.code === '' ? 'network' : 'unknown' }
      }
      return data.length === 0 ? { ok: false, error: 'not-found' } : { ok: true }
    },
  }
}

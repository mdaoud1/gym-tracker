import { validateSetInput, type HistorySet, type TimerPhase } from '../../domain/index.ts'
import { isExactReorder, nextPosition } from '../../domain/index.ts'
import type { Workout, WorkoutRepository, WorkoutWriteError } from '../workoutRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import { INVALID_UUID_CODE, notFoundOrUnknown, signedInUserId } from './repositoryHelpers.ts'

const TREE = `id, split_day_id, started_at, ended_at, timer_phase, phase_started_at, active_seconds, rest_seconds, notes,
  split_days (name),
  workout_exercises (id, exercise_id, position, target_sets, target_reps, notes,
    exercises (name, archived_at, is_compound, equipment),
    sets (id, set_number, weight_lb, reps, rpe, is_warmup, completed_at))`

const HISTORY = `id, set_number, weight_lb, reps, rpe, is_warmup, completed_at,
  workout_exercises!inner (id, exercise_id, position, notes, workouts!inner (id, started_at, ended_at))`
// PostgREST caps a response (1000 rows by default); history is read in pages of this size.
const HISTORY_PAGE = 1000

// unique_violation: the one-in-progress-per-user index (a workout is already in progress).
const UNIQUE_VIOLATION = '23505'
// check_violation: e.g. a workout ending before it started.
const CHECK_VIOLATION = '23514'
// start_workout raises no_data_found (P0002) for a split day that isn't the caller's.
const NOT_FOUND_CODES = new Set(['P0002', INVALID_UUID_CODE])
// Logging a set: RLS refuses a workout exercise that isn't the user's (42501); a missing one fails the foreign key (23503).
const SET_PARENT_NOT_FOUND_CODES = new Set(['42501', '23503', INVALID_UUID_CODE])
// Deleting a set or a workout exercise: a missing row (or parent) is not found. delete_set raises 42501
// when the caller isn't signed in, so it is left out: the session may come back.
const ROW_NOT_FOUND_CODES = new Set(['23503', 'P0002', INVALID_UUID_CODE])

/**
 * A failed write's error. Postgres refusing the write itself is a rejection the session rolls back
 * instead of retrying: `notFoundCodes` → `not-found`, another unique violation (e.g. a taken set number)
 * → `conflict`, any other data exception (class 22) or integrity violation (class 23, e.g. a check)
 * → `invalid-input`. Anything else (no network, server down, an expired sign-in) is `unknown`: retried.
 */
function writeError(error: { code: string }, notFoundCodes: ReadonlySet<string>): WorkoutWriteError {
  if (notFoundCodes.has(error.code)) return 'not-found'
  if (error.code === UNIQUE_VIOLATION) return 'conflict'
  if (/^2[23][0-9A-Z]{3}$/.test(error.code)) return 'invalid-input'
  return 'unknown'
}

type WorkoutRow = {
  id: string
  split_day_id: string | null
  started_at: string
  ended_at: string | null
  timer_phase: string
  phase_started_at: string
  active_seconds: number
  rest_seconds: number
  notes: string | null
  split_days: { name: string } | null
  workout_exercises: {
    id: string
    exercise_id: string
    position: number
    target_sets: number | null
    target_reps: number | null
    notes: string | null
    exercises: { name: string; archived_at: string | null; is_compound: boolean; equipment: string | null } | null
    sets: {
      id: string
      set_number: number
      weight_lb: number
      reps: number
      rpe: number | null
      is_warmup: boolean
      completed_at: string
    }[]
  }[]
}

function toWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    splitDayId: row.split_day_id,
    splitDayName: row.split_days?.name ?? null,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    timer: {
      phase: row.timer_phase as TimerPhase,
      phaseStartedAt: row.phase_started_at,
      activeSeconds: row.active_seconds,
      restSeconds: row.rest_seconds,
    },
    notes: row.notes,
    exercises: row.workout_exercises.map((item) => ({
      id: item.id,
      exerciseId: item.exercise_id,
      exerciseName: item.exercises?.name ?? '',
      exerciseArchived: item.exercises?.archived_at != null,
      isCompound: item.exercises?.is_compound ?? false,
      equipment: item.exercises?.equipment ?? null,
      position: item.position,
      targetSets: item.target_sets,
      targetReps: item.target_reps,
      notes: item.notes,
      sets: item.sets.map((set) => ({
        id: set.id,
        setNumber: set.set_number,
        weightLb: Number(set.weight_lb),
        reps: set.reps,
        rpe: set.rpe === null ? null : Number(set.rpe),
        isWarmup: set.is_warmup,
        completedAt: set.completed_at,
      })),
    })),
  }
}

/** `pageSize` exists so the contract test can prove paging with a few rows (default: the API's 1000-row cap). */
export function createSupabaseWorkoutRepository(
  client: GymSupabaseClient,
  options: { pageSize?: number } = {},
): WorkoutRepository {
  const pageSize = options.pageSize ?? HISTORY_PAGE
  /** Workouts as trees, exercises by position and sets by set number. RLS limits rows to the user's own. */
  function selectTrees() {
    return client
      .from('workouts')
      .select(TREE)
      .order('position', { referencedTable: 'workout_exercises', ascending: true })
      .order('id', { referencedTable: 'workout_exercises', ascending: true })
      .order('set_number', { referencedTable: 'workout_exercises.sets', ascending: true })
  }

  return {
    async listFinished() {
      // RLS limits rows to the signed-in user's workouts. Paged: the API returns at most 1000 rows a request.
      const refs: { splitDayId: string | null; endedAt: string }[] = []
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await client
          .from('workouts')
          .select('split_day_id, ended_at')
          .not('ended_at', 'is', null)
          .order('ended_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, from + pageSize - 1)
        if (error) throw new Error(`Could not load finished workouts: ${error.message}`)
        for (const row of data) if (row.ended_at !== null) refs.push({ splitDayId: row.split_day_id, endedAt: row.ended_at })
        if (data.length < pageSize) return refs
      }
    },

    async listFinishedSummaries() {
      // RLS limits rows to the signed-in user's workouts. Sets are counted here from their warm-up flags.
      // Paged: the API returns at most 1000 rows a request.
      const rows = []
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await client
          .from('workouts')
          .select('id, started_at, ended_at, active_seconds, rest_seconds, split_days (name), workout_exercises (sets (is_warmup))')
          .not('ended_at', 'is', null)
          .order('ended_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + pageSize - 1)
        if (error) throw new Error(`Could not load finished workouts: ${error.message}`)
        rows.push(...data)
        if (data.length < pageSize) break
      }
      return rows.flatMap((row) => {
        if (row.ended_at === null) return []
        const sets = row.workout_exercises.flatMap((item) => item.sets)
        const warmupSetCount = sets.filter((set) => set.is_warmup).length
        return [
          {
            id: row.id,
            startedAt: row.started_at,
            endedAt: row.ended_at,
            splitDayName: row.split_days?.name ?? null,
            activeSeconds: row.active_seconds,
            restSeconds: row.rest_seconds,
            workingSetCount: sets.length - warmupSetCount,
            warmupSetCount,
          },
        ]
      })
    },

    async getInProgress() {
      const { data, error } = await selectTrees().is('ended_at', null).maybeSingle()
      if (error) throw new Error(`Could not load the workout in progress: ${error.message}`)
      return data === null ? null : toWorkout(data)
    },

    async get(workoutId) {
      const { data, error } = await selectTrees().eq('id', workoutId).maybeSingle()
      if (error?.code === INVALID_UUID_CODE) return null
      if (error) throw new Error(`Could not load the workout: ${error.message}`)
      return data === null ? null : toWorkout(data)
    },

    async exerciseHistory(exerciseIds) {
      const history: Record<string, HistorySet[]> = Object.fromEntries(exerciseIds.map((id) => [id, []]))
      if (exerciseIds.length === 0) return history
      // RLS limits rows to the signed-in user's sets. Ordered by id so pages don't overlap.
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await client
          .from('sets')
          .select(HISTORY)
          .in('workout_exercises.exercise_id', [...exerciseIds])
          .order('id', { ascending: true })
          .range(from, from + pageSize - 1)
        if (error) throw new Error(`Could not load exercise history: ${error.message}`)
        for (const row of data) {
          const item = row.workout_exercises
          history[item.exercise_id]?.push({
            id: row.id,
            workoutId: item.workouts.id,
            workoutStartedAt: item.workouts.started_at,
            workoutEndedAt: item.workouts.ended_at,
            workoutExerciseId: item.id,
            workoutExercisePosition: item.position,
            workoutExerciseNotes: item.notes,
            setNumber: row.set_number,
            weightLb: Number(row.weight_lb),
            reps: row.reps,
            rpe: row.rpe === null ? null : Number(row.rpe),
            isWarmup: row.is_warmup,
            completedAt: row.completed_at,
          })
        }
        if (data.length < pageSize) return history
      }
    },

    async start(splitDayId, startedAt) {
      if (Number.isNaN(Date.parse(startedAt))) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // The generated types mark every function argument non-null; start_workout takes null for an empty workout.
      const { data, error } = await client.rpc('start_workout', {
        split_day_id: splitDayId as string,
        started_at: startedAt,
      })
      if (error?.code === UNIQUE_VIOLATION) return { ok: false, error: 'conflict' }
      if (error) return { ok: false, error: NOT_FOUND_CODES.has(error.code) ? 'not-found' : 'unknown' }
      return { ok: true, workoutId: data }
    },

    async logSet(set) {
      if (!validateSetInput(set).ok || !Number.isInteger(set.setNumber) || set.setNumber < 1) {
        return { ok: false, error: 'invalid-input' }
      }
      if (Number.isNaN(Date.parse(set.completedAt))) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // log_set moves the sets at or after this number down one (a warm-up before the working sets) and
      // ignores a set id it already has, so a retry never shifts twice.
      const { error } = await client.rpc('log_set', {
        set_id: set.id,
        workout_exercise_id: set.workoutExerciseId,
        set_number: set.setNumber,
        weight_lb: set.weightLb,
        reps: set.reps,
        // The generated types mark every argument non-null; log_set stores null as no RPE.
        rpe: set.rpe as number,
        is_warmup: set.isWarmup,
        completed_at: set.completedAt,
      })
      if (!error) return { ok: true }
      // A retry of an insert that already reached the server: the set is stored.
      if (error.code === UNIQUE_VIOLATION && error.message.includes('sets_pkey')) return { ok: true }
      return { ok: false, error: writeError(error, SET_PARENT_NOT_FOUND_CODES) }
    },

    async updateSet(setId, input) {
      if (!validateSetInput(input).ok) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // completed_at and set_number are deliberately left alone. RLS hides other users' sets (no row updated).
      const { data, error } = await client
        .from('sets')
        .update({ weight_lb: input.weightLb, reps: input.reps, rpe: input.rpe, is_warmup: input.isWarmup })
        .eq('id', setId)
        .select('id')
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async deleteSet(setId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const { error } = await client.rpc('delete_set', { set_id: setId })
      // An id that isn't a UUID names no set: nothing to delete.
      if (error?.code === INVALID_UUID_CODE) return { ok: true }
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return { ok: true }
    },

    async addExercise(workoutId, exerciseId, id) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Reading the workout first tells "not mine or missing" apart and finds the end of its list.
      const workout = await client
        .from('workouts')
        .select('id, workout_exercises (id, position)')
        .eq('id', workoutId)
        .maybeSingle()
      if (workout.error) return { ok: false, error: notFoundOrUnknown(workout.error, NOT_FOUND_CODES) }
      if (!workout.data) return { ok: false, error: 'not-found' }
      const items = workout.data.workout_exercises
      // A retry of an insert that already reached the server: the exercise is stored.
      if (items.some((item) => item.id === id)) return { ok: true }
      const position = nextPosition(items.map((item) => item.position))

      const { error } = await client
        .from('workout_exercises')
        .insert({ id, workout_id: workoutId, exercise_id: exerciseId, position })
      if (!error) return { ok: true }
      if (error.code === UNIQUE_VIOLATION && error.message.includes('workout_exercises_pkey')) return { ok: true }
      // RLS refuses an exercise the user can't read; a missing one fails the foreign key.
      return { ok: false, error: writeError(error, SET_PARENT_NOT_FOUND_CODES) }
    },

    async removeExercise(workoutExerciseId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Its sets go with it (cascade). RLS hides other users' rows, so their removal deletes nothing.
      const { error } = await client.from('workout_exercises').delete().eq('id', workoutExerciseId)
      if (error && error.code !== INVALID_UUID_CODE) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return { ok: true }
    },

    async reorderExercises(workoutId, ids) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const workout = await client
        .from('workouts')
        .select('id, workout_exercises (id, exercise_id, target_sets, target_reps)')
        .eq('id', workoutId)
        .maybeSingle()
      if (workout.error) return { ok: false, error: notFoundOrUnknown(workout.error, NOT_FOUND_CODES) }
      if (!workout.data) return { ok: false, error: 'not-found' }
      const items = new Map(workout.data.workout_exercises.map((item) => [item.id, item]))
      // Exactly the workout's current exercises: an upsert must never insert one back or move one in from elsewhere.
      if (!isExactReorder([...items.keys()], ids)) return { ok: false, error: 'invalid-input' }

      // One request rewrites every position (no unique index on position, so no swap conflicts).
      const rows = ids.map((id, position) => ({ ...items.get(id)!, workout_id: workoutId, position }))
      const { error } = await client.from('workout_exercises').upsert(rows, { onConflict: 'id' })
      // RLS refuses a row that isn't the user's (42501).
      return error ? { ok: false, error: writeError(error, SET_PARENT_NOT_FOUND_CODES) } : { ok: true }
    },

    async saveTimer(workoutId, timer) {
      const validTotal = (seconds: number) => Number.isInteger(seconds) && seconds >= 0
      if (
        !['idle', 'active', 'rest'].includes(timer.phase) ||
        Number.isNaN(Date.parse(timer.phaseStartedAt)) ||
        !validTotal(timer.activeSeconds) ||
        !validTotal(timer.restSeconds)
      ) {
        return { ok: false, error: 'invalid-input' }
      }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Only an in-progress workout; RLS hides other users' workouts, so those update no row.
      const { data, error } = await client
        .from('workouts')
        .update({
          timer_phase: timer.phase,
          phase_started_at: timer.phaseStartedAt,
          active_seconds: timer.activeSeconds,
          rest_seconds: timer.restSeconds,
        })
        .eq('id', workoutId)
        .is('ended_at', null)
        .select('id')
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async finish(workoutId, endedAt, totals) {
      const validTotal = (seconds: number) => Number.isInteger(seconds) && seconds >= 0
      if (Number.isNaN(Date.parse(endedAt)) || !validTotal(totals.activeSeconds) || !validTotal(totals.restSeconds)) {
        return { ok: false, error: 'invalid-input' }
      }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Only an in-progress workout; RLS hides other users' workouts, so those update no row.
      const { data, error } = await client
        .from('workouts')
        .update({ ended_at: endedAt, active_seconds: totals.activeSeconds, rest_seconds: totals.restSeconds })
        .eq('id', workoutId)
        .is('ended_at', null)
        .select('id')
      if (error?.code === INVALID_UUID_CODE) return { ok: false, error: 'not-found' }
      // check_violation: ended_at before started_at.
      if (error?.code === CHECK_VIOLATION) return { ok: false, error: 'invalid-input' }
      if (error) return { ok: false, error: 'unknown' }
      if (data.length === 1) return { ok: true }

      // No in-progress row: a retry of a finish that already reached the server, or not finishable.
      const existing = await client.from('workouts').select('ended_at').eq('id', workoutId).maybeSingle()
      if (existing.error) return { ok: false, error: 'unknown' }
      const finishedEarlier = existing.data?.ended_at != null && Date.parse(existing.data.ended_at) === Date.parse(endedAt)
      return finishedEarlier ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async saveNotes(workoutId, notes) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client.from('workouts').update({ notes }).eq('id', workoutId).select('id')
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async saveExerciseNotes(workoutExerciseId, notes) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // RLS hides other users' workout exercises, so those update no row.
      const { data, error } = await client
        .from('workout_exercises')
        .update({ notes })
        .eq('id', workoutExerciseId)
        .select('id')
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async discard(workoutId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Only an in-progress workout; its exercises and sets go with it (cascade).
      const { data, error } = await client.from('workouts').delete().eq('id', workoutId).is('ended_at', null).select('id')
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async deleteFinished(workoutId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Only a finished workout; its exercises and sets go with it (cascade).
      const { data, error } = await client
        .from('workouts')
        .delete()
        .eq('id', workoutId)
        .not('ended_at', 'is', null)
        .select('id')
      if (error) return { ok: false, error: writeError(error, ROW_NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },
  }
}

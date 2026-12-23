import {
  byPosition,
  DEFAULT_SPLIT_TARGETS,
  isExactReorder,
  nextPosition,
  planSplitDayReplacement,
  validateSplitTargets,
  validName,
  type SplitTargets,
} from '../../domain/index.ts'
import type { Split, SplitDayExercise, SplitRepository } from '../splitRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import { INVALID_UUID_CODE, notFoundOrUnknown, signedInUserId } from './repositoryHelpers.ts'

const EXERCISE_ITEM = 'id, exercise_id, position, target_sets, target_reps, exercises (name, archived_at)'
const TREE = `id, name, is_active,
  split_days (id, name, position,
    split_day_exercises (${EXERCISE_ITEM}))`

// Postgres unique_violation: another split became active first (the one-active-split index).
const UNIQUE_VIOLATION = '23505'
// set_active_split raises no_data_found (P0002) for a split that isn't the caller's;
// invalid_text_representation (22P02) is an id that isn't a UUID at all.
const NOT_FOUND_CODES = new Set(['P0002', INVALID_UUID_CODE])
// Adding an exercise: RLS refuses one the user can't read (42501); a missing one fails the foreign key (23503).
const EXERCISE_NOT_FOUND_CODES = new Set(['42501', '23503', INVALID_UUID_CODE])

type SplitDayExerciseRow = {
  id: string
  exercise_id: string
  position: number
  target_sets: number
  target_reps: number
  exercises: { name: string; archived_at: string | null } | null
}

type SplitRow = {
  id: string
  name: string
  is_active: boolean
  split_days: {
    id: string
    name: string
    position: number
    split_day_exercises: SplitDayExerciseRow[]
  }[]
}

function toSplitDayExercise(item: SplitDayExerciseRow): SplitDayExercise {
  return {
    id: item.id,
    exerciseId: item.exercise_id,
    exerciseName: item.exercises?.name ?? '',
    exerciseArchived: item.exercises?.archived_at != null,
    position: item.position,
    targetSets: item.target_sets,
    targetReps: item.target_reps,
  }
}

function toTargetColumns(targets: SplitTargets) {
  return { target_sets: targets.targetSets, target_reps: targets.targetReps }
}

function toSplit(row: SplitRow): Split {
  return {
    id: row.id,
    name: row.name,
    isActive: row.is_active,
    days: row.split_days.map((day) => ({
      id: day.id,
      name: day.name,
      position: day.position,
      exercises: day.split_day_exercises.map(toSplitDayExercise),
    })),
  }
}

export function createSupabaseSplitRepository(client: GymSupabaseClient): SplitRepository {
  return {
    async list() {
      const { data, error } = await client
        .from('splits')
        .select(TREE)
        .order('name', { ascending: true })
        .order('id', { ascending: true })
        .order('position', { referencedTable: 'split_days', ascending: true })
        .order('id', { referencedTable: 'split_days', ascending: true })
        .order('position', { referencedTable: 'split_days.split_day_exercises', ascending: true })
        .order('id', { referencedTable: 'split_days.split_day_exercises', ascending: true })
      if (error) throw new Error(`Could not load splits: ${error.message}`)
      return data.map(toSplit)
    },

    async create(name) {
      const trimmed = validName(name)
      if (trimmed === null) return { ok: false, error: 'invalid-input' }
      const userId = await signedInUserId(client)
      if (!userId) return { ok: false, error: 'not-signed-in' }

      const existing = await client.from('splits').select('id', { count: 'exact', head: true })
      if (existing.error) return { ok: false, error: 'unknown' }
      const insert = (isActive: boolean) =>
        client.from('splits').insert({ user_id: userId, name: trimmed, is_active: isActive }).select('id, name, is_active').single()

      let result = await insert(existing.count === 0)
      // Another first split won the race to be active: this one is created inactive instead.
      if (result.error?.code === UNIQUE_VIOLATION) result = await insert(false)
      if (result.error) return { ok: false, error: 'unknown' }
      return { ok: true, split: { id: result.data.id, name: result.data.name, isActive: result.data.is_active, days: [] } }
    },

    async rename(splitId, name) {
      const trimmed = validName(name)
      if (trimmed === null) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client.from('splits').update({ name: trimmed }).eq('id', splitId).select('id')
      if (error) return { ok: false, error: 'unknown' }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },
    async delete(splitId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Split days cascade; past workouts keep their data (their split_day_id becomes null).
      const { data, error } = await client.from('splits').delete().eq('id', splitId).select('id')
      if (error) return { ok: false, error: 'unknown' }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },
    async setActive(splitId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const { error } = await client.rpc('set_active_split', splitId === null ? {} : { split_id: splitId })
      if (!error) return { ok: true }
      return { ok: false, error: notFoundOrUnknown(error, NOT_FOUND_CODES) }
    },

    async addSplitDay(splitId, name) {
      const trimmed = validName(name)
      if (trimmed === null) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Reading the split first tells "not mine or missing" apart and finds the end of the rotation.
      const split = await client.from('splits').select('id, split_days (position)').eq('id', splitId).maybeSingle()
      if (split.error) return { ok: false, error: notFoundOrUnknown(split.error, NOT_FOUND_CODES) }
      if (!split.data) return { ok: false, error: 'not-found' }
      const position = nextPosition(split.data.split_days.map((day) => day.position))

      const { data, error } = await client
        .from('split_days')
        .insert({ split_id: splitId, name: trimmed, position })
        .select('id, name, position')
        .single()
      if (error) return { ok: false, error: 'unknown' }
      return { ok: true, splitDay: { ...data, exercises: [] } }
    },

    async renameSplitDay(splitDayId, name) {
      const trimmed = validName(name)
      if (trimmed === null) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client.from('split_days').update({ name: trimmed }).eq('id', splitDayId).select('id')
      if (error) return { ok: false, error: notFoundOrUnknown(error, NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async deleteSplitDay(splitDayId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Its exercises cascade; past workouts keep their data (their split_day_id becomes null).
      // The other days keep their positions: gaps are harmless, positions only sort.
      const { data, error } = await client.from('split_days').delete().eq('id', splitDayId).select('id')
      if (error) return { ok: false, error: notFoundOrUnknown(error, NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async reorderSplitDays(splitId, splitDayIds) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const split = await client.from('splits').select('id, split_days (id, name)').eq('id', splitId).maybeSingle()
      if (split.error) return { ok: false, error: notFoundOrUnknown(split.error, NOT_FOUND_CODES) }
      if (!split.data) return { ok: false, error: 'not-found' }
      const names = new Map(split.data.split_days.map((day) => [day.id, day.name]))
      // Exactly the split's current days: an upsert must never insert a day back or move one in from elsewhere.
      if (!isExactReorder([...names.keys()], splitDayIds)) {
        return { ok: false, error: 'invalid-input' }
      }

      // One request rewrites every position (there is no unique index on position, so no swap conflicts).
      const rows = splitDayIds.map((id, position) => ({ id, split_id: splitId, name: names.get(id)!, position }))
      const { error } = await client.from('split_days').upsert(rows, { onConflict: 'id' })
      return error ? { ok: false, error: 'unknown' } : { ok: true }
    },

    async addSplitDayExercise(splitDayId, exerciseId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // Reading the split day first tells "not mine or missing" apart and finds the end of its list.
      const day = await client
        .from('split_days')
        .select('id, split_day_exercises (position)')
        .eq('id', splitDayId)
        .maybeSingle()
      if (day.error) return { ok: false, error: notFoundOrUnknown(day.error, NOT_FOUND_CODES) }
      if (!day.data) return { ok: false, error: 'not-found' }
      const position = nextPosition(day.data.split_day_exercises.map((item) => item.position))

      const { data, error } = await client
        .from('split_day_exercises')
        .insert({ split_day_id: splitDayId, exercise_id: exerciseId, position, ...toTargetColumns(DEFAULT_SPLIT_TARGETS) })
        .select(EXERCISE_ITEM)
        .single()
      // RLS refuses an exercise the user can't read; a missing one fails the foreign key.
      if (error) return { ok: false, error: notFoundOrUnknown(error, EXERCISE_NOT_FOUND_CODES) }
      return { ok: true, splitDayExercise: toSplitDayExercise(data) }
    },

    async updateSplitDayExerciseTargets(splitDayExerciseId, targets) {
      if (!validateSplitTargets(targets).ok) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client
        .from('split_day_exercises')
        .update(toTargetColumns(targets))
        .eq('id', splitDayExerciseId)
        .select('id')
      if (error) return { ok: false, error: notFoundOrUnknown(error, NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async removeSplitDayExercise(splitDayExerciseId) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      // The others keep their positions: gaps are harmless, positions only sort.
      const { data, error } = await client.from('split_day_exercises').delete().eq('id', splitDayExerciseId).select('id')
      if (error) return { ok: false, error: notFoundOrUnknown(error, NOT_FOUND_CODES) }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },

    async reorderSplitDayExercises(splitDayId, splitDayExerciseIds) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const day = await client
        .from('split_days')
        .select('id, split_day_exercises (id, exercise_id, target_sets, target_reps)')
        .eq('id', splitDayId)
        .maybeSingle()
      if (day.error) return { ok: false, error: notFoundOrUnknown(day.error, NOT_FOUND_CODES) }
      if (!day.data) return { ok: false, error: 'not-found' }
      const items = new Map(day.data.split_day_exercises.map((item) => [item.id, item]))
      // Exactly the day's current exercises: an upsert must never insert one back or move one in from elsewhere.
      if (!isExactReorder([...items.keys()], splitDayExerciseIds)) {
        return { ok: false, error: 'invalid-input' }
      }

      // One request rewrites every position (no unique index on position, so no swap conflicts).
      const rows = splitDayExerciseIds.map((id, position) => ({ ...items.get(id)!, split_day_id: splitDayId, position }))
      const { error } = await client.from('split_day_exercises').upsert(rows, { onConflict: 'id' })
      return error ? { ok: false, error: 'unknown' } : { ok: true }
    },

    async replaceSplitDayExercises(splitDayId, exercises) {
      if (exercises.length === 0) return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }

      const day = await client
        .from('split_days')
        .select(`id, split_day_exercises (${EXERCISE_ITEM})`)
        .eq('id', splitDayId)
        .maybeSingle()
      if (day.error) return { ok: false, error: notFoundOrUnknown(day.error, NOT_FOUND_CODES) }
      if (!day.data) return { ok: false, error: 'not-found' }
      const plan = planSplitDayReplacement(day.data.split_day_exercises.map(toSplitDayExercise), exercises)

      // Kept rows are updated and new ones inserted in one request; a row without an id gets the column default.
      const rows = plan.items.map(({ id, exerciseId, position, ...targets }) => ({
        ...(id === null ? {} : { id }),
        split_day_id: splitDayId,
        exercise_id: exerciseId,
        position,
        ...toTargetColumns(targets),
      }))
      const written = await client
        .from('split_day_exercises')
        .upsert(rows, { onConflict: 'id', defaultToNull: false })
        .select(EXERCISE_ITEM)
      if (written.error) return { ok: false, error: notFoundOrUnknown(written.error, EXERCISE_NOT_FOUND_CODES) }

      if (plan.removedIds.length > 0) {
        const removed = await client.from('split_day_exercises').delete().in('id', plan.removedIds)
        if (removed.error) return { ok: false, error: 'unknown' }
      }
      return { ok: true, exercises: written.data.map(toSplitDayExercise).sort(byPosition) }
    },
  }
}

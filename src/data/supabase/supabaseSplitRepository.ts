import type { Split, SplitRepository } from '../splitRepository.ts'
import type { GymSupabaseClient } from './client.ts'

const TREE = `id, name, is_active,
  split_days (id, name, position,
    split_day_exercises (id, exercise_id, position, target_sets, target_reps, exercises (name, archived_at)))`

// Postgres unique_violation: another split became active first (the one-active-split index).
const UNIQUE_VIOLATION = '23505'
// set_active_split raises no_data_found (P0002) for a split that isn't the caller's;
// invalid_text_representation (22P02) is an id that isn't a UUID at all.
const NOT_FOUND_CODES = new Set(['P0002', '22P02'])

type SplitRow = {
  id: string
  name: string
  is_active: boolean
  split_days: {
    id: string
    name: string
    position: number
    split_day_exercises: {
      id: string
      exercise_id: string
      position: number
      target_sets: number
      target_reps: number
      exercises: { name: string; archived_at: string | null } | null
    }[]
  }[]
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
      exercises: day.split_day_exercises.map((item) => ({
        id: item.id,
        exerciseId: item.exercise_id,
        exerciseName: item.exercises?.name ?? '',
        exerciseArchived: item.exercises?.archived_at != null,
        position: item.position,
        targetSets: item.target_sets,
        targetReps: item.target_reps,
      })),
    })),
  }
}

export function createSupabaseSplitRepository(client: GymSupabaseClient): SplitRepository {
  async function signedInUserId(): Promise<string | null> {
    const { data } = await client.auth.getSession()
    return data.session?.user.id ?? null
  }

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
      const trimmed = name.trim()
      if (trimmed === '') return { ok: false, error: 'invalid-input' }
      const userId = await signedInUserId()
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
      const trimmed = name.trim()
      if (trimmed === '') return { ok: false, error: 'invalid-input' }
      if (!(await signedInUserId())) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client.from('splits').update({ name: trimmed }).eq('id', splitId).select('id')
      if (error) return { ok: false, error: 'unknown' }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },
    async delete(splitId) {
      if (!(await signedInUserId())) return { ok: false, error: 'not-signed-in' }

      // Split days cascade; past workouts keep their data (their split_day_id becomes null).
      const { data, error } = await client.from('splits').delete().eq('id', splitId).select('id')
      if (error) return { ok: false, error: 'unknown' }
      return data.length === 1 ? { ok: true } : { ok: false, error: 'not-found' }
    },
    async setActive(splitId) {
      if (!(await signedInUserId())) return { ok: false, error: 'not-signed-in' }

      const { error } = await client.rpc('set_active_split', splitId === null ? {} : { split_id: splitId })
      if (!error) return { ok: true }
      if (NOT_FOUND_CODES.has(error.code)) return { ok: false, error: 'not-found' }
      return { ok: false, error: 'unknown' }
    },
  }
}

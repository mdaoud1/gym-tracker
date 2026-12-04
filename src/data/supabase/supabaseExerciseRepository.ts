import { validateCustomExerciseInput, type CustomExerciseInput } from '../../domain/index.ts'
import type { Exercise, ExerciseRepository, ExerciseWriteResult } from '../exerciseRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import type { Tables, TablesUpdate } from './database.types.ts'

const COLUMNS = 'id, owner_id, name, primary_muscles, equipment, image_url, instructions, is_compound, archived_at'

// PostgREST returns at most 1000 rows per request, so the library is read in pages.
const PAGE_SIZE = 1000

// invalid_text_representation: an id that is not a UUID names no exercise.
const INVALID_UUID_CODE = '22P02'

function toExercise(row: Tables<'exercises'>): Exercise {
  return {
    id: row.id,
    name: row.name,
    primaryMuscles: row.primary_muscles,
    equipment: row.equipment,
    imageUrl: row.image_url,
    instructions: row.instructions,
    isCompound: row.is_compound,
    isBuiltIn: row.owner_id === null,
    archivedAt: row.archived_at,
  }
}

/** The validated input as exercise columns, or null if the domain rules reject it. */
function toColumns(input: CustomExerciseInput) {
  const validation = validateCustomExerciseInput(input)
  if (!validation.ok) return null
  const { name, primaryMuscles, equipment, isCompound, instructions } = validation.input
  return {
    name,
    primary_muscles: [...primaryMuscles],
    equipment,
    is_compound: isCompound,
    instructions,
  } satisfies TablesUpdate<'exercises'>
}

export function createSupabaseExerciseRepository(client: GymSupabaseClient): ExerciseRepository {
  async function signedInUserId(): Promise<string | null> {
    const { data } = await client.auth.getSession()
    return data.session?.user.id ?? null
  }

  /**
   * Updates one of the user's custom exercises. RLS lets a user update only their own rows, so a
   * missing id, another user's exercise and a built-in all match nothing: `not-found`.
   */
  async function updateOwn(id: string, columns: TablesUpdate<'exercises'>): Promise<ExerciseWriteResult> {
    if (!(await signedInUserId())) return { ok: false, error: 'not-signed-in' }
    const { data, error } = await client
      .from('exercises')
      .update(columns)
      .eq('id', id)
      .not('owner_id', 'is', null)
      .select(COLUMNS)
      .maybeSingle()
    if (error) return { ok: false, error: error.code === INVALID_UUID_CODE ? 'not-found' : 'unknown' }
    if (!data) return { ok: false, error: 'not-found' }
    return { ok: true, exercise: toExercise(data) }
  }

  return {
    async list() {
      const exercises: Exercise[] = []
      for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await client
          .from('exercises')
          .select(COLUMNS)
          .order('id', { ascending: true })
          .range(from, from + PAGE_SIZE - 1)
        if (error) throw new Error(`Could not load exercises: ${error.message}`)
        exercises.push(...data.map(toExercise))
        if (data.length < PAGE_SIZE) return exercises
      }
    },

    async createCustom(input): Promise<ExerciseWriteResult> {
      const columns = toColumns(input)
      if (!columns) return { ok: false, error: 'invalid-input' }
      const userId = await signedInUserId()
      if (!userId) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client
        .from('exercises')
        .insert({ ...columns, owner_id: userId })
        .select(COLUMNS)
        .single()
      if (error) return { ok: false, error: 'unknown' }
      return { ok: true, exercise: toExercise(data) }
    },

    async updateCustom(id, input) {
      const columns = toColumns(input)
      if (!columns) return { ok: false, error: 'invalid-input' }
      return updateOwn(id, columns)
    },

    async duplicate(builtInId) {
      const userId = await signedInUserId()
      if (!userId) return { ok: false, error: 'not-signed-in' }
      const { data: builtIn, error: readError } = await client
        .from('exercises')
        .select(COLUMNS)
        .eq('id', builtInId)
        .is('owner_id', null)
        .maybeSingle()
      if (readError) return { ok: false, error: readError.code === INVALID_UUID_CODE ? 'not-found' : 'unknown' }
      if (!builtIn) return { ok: false, error: 'not-found' }

      const { data, error } = await client
        .from('exercises')
        .insert({
          owner_id: userId,
          name: `${builtIn.name} (copy)`,
          primary_muscles: builtIn.primary_muscles,
          equipment: builtIn.equipment,
          image_url: builtIn.image_url,
          instructions: builtIn.instructions,
          is_compound: builtIn.is_compound,
        })
        .select(COLUMNS)
        .single()
      if (error) return { ok: false, error: 'unknown' }
      return { ok: true, exercise: toExercise(data) }
    },

    async archive(id) {
      const userId = await signedInUserId()
      if (!userId) return { ok: false, error: 'not-signed-in' }
      const { data, error } = await client
        .from('exercises')
        .select(COLUMNS)
        .eq('id', id)
        .eq('owner_id', userId)
        .maybeSingle()
      if (error) return { ok: false, error: error.code === INVALID_UUID_CODE ? 'not-found' : 'unknown' }
      if (!data) return { ok: false, error: 'not-found' }
      // Already archived: keep the original archived time.
      if (data.archived_at !== null) return { ok: true, exercise: toExercise(data) }
      return updateOwn(id, { archived_at: new Date().toISOString() })
    },
  }
}

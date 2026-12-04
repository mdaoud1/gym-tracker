import type { Exercise, ExerciseRepository } from '../exerciseRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import type { Tables } from './database.types.ts'

const COLUMNS = 'id, owner_id, name, primary_muscles, equipment, image_url, instructions, is_compound, archived_at'

// PostgREST returns at most 1000 rows per request, so the library is read in pages.
const PAGE_SIZE = 1000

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

export function createSupabaseExerciseRepository(client: GymSupabaseClient): ExerciseRepository {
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
  }
}

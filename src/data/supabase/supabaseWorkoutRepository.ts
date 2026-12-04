import type { WorkoutRepository } from '../workoutRepository.ts'
import type { GymSupabaseClient } from './client.ts'

export function createSupabaseWorkoutRepository(client: GymSupabaseClient): WorkoutRepository {
  return {
    async listFinished() {
      // RLS limits rows to the signed-in user's workouts.
      const { data, error } = await client
        .from('workouts')
        .select('split_day_id, ended_at')
        .not('ended_at', 'is', null)
        .order('ended_at', { ascending: true })
        .order('id', { ascending: true })
      if (error) throw new Error(`Could not load finished workouts: ${error.message}`)
      return data.flatMap((row) => (row.ended_at === null ? [] : [{ splitDayId: row.split_day_id, endedAt: row.ended_at }]))
    },
  }
}

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseWorkoutRepository } from './supabaseWorkoutRepository.ts'
import type { WorkoutRepository } from '../workoutRepository.ts'

describe('WorkoutRepository', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aRepo: WorkoutRepository
  let bRepo: WorkoutRepository
  const aSplitIds: string[] = []
  const aWorkoutIds: string[] = []
  const bWorkoutIds: string[] = []

  /** Inserts a workout for the user; both timestamps come from this clock (ended_at must not precede started_at). */
  async function insertWorkout(
    user: SignedInTestUser,
    fields: { splitDayId?: string; startedAt: string; endedAt: string | null },
  ): Promise<string> {
    const { data, error } = await user.client
      .from('workouts')
      .insert({
        user_id: user.session.userId,
        split_day_id: fields.splitDayId ?? null,
        started_at: fields.startedAt,
        ended_at: fields.endedAt,
      })
      .select('id')
      .single()
    if (error) throw new Error(`Could not create workout: ${error.message}`)
    ;(user === a ? aWorkoutIds : bWorkoutIds).push(data.id)
    return data.id
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aRepo = createSupabaseWorkoutRepository(a.client)
    bRepo = createSupabaseWorkoutRepository(b.client)
  })

  afterAll(async () => {
    if (aWorkoutIds.length > 0) await a.client.from('workouts').delete().in('id', aWorkoutIds)
    if (bWorkoutIds.length > 0) await b.client.from('workouts').delete().in('id', bWorkoutIds)
    if (aSplitIds.length > 0) await a.client.from('splits').delete().in('id', aSplitIds)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it("lists only the user's finished workouts as rotation refs, oldest first; B never sees A's", async () => {
    const split = await a.client
      .from('splits')
      .insert({ user_id: a.session.userId, name: 'Contract test: rotation', is_active: false })
      .select('id')
      .single()
    if (split.error) throw new Error(split.error.message)
    aSplitIds.push(split.data.id)
    const day = await a.client
      .from('split_days')
      .insert({ split_id: split.data.id, name: 'Push', position: 0 })
      .select('id')
      .single()
    if (day.error) throw new Error(day.error.message)

    await insertWorkout(a, {
      splitDayId: day.data.id,
      startedAt: '2026-03-02T17:00:00+00:00',
      endedAt: '2026-03-02T18:00:00+00:00',
    })
    await insertWorkout(a, { startedAt: '2026-03-01T17:00:00+00:00', endedAt: '2026-03-01T18:00:00+00:00' })
    await insertWorkout(a, { splitDayId: day.data.id, startedAt: '2026-03-03T17:00:00+00:00', endedAt: null })
    await insertWorkout(b, { startedAt: '2026-03-04T17:00:00+00:00', endedAt: '2026-03-04T18:00:00+00:00' })

    const aRefs = await aRepo.listFinished()
    const bRefs = await bRepo.listFinished()

    expect(aRefs).toEqual([
      { splitDayId: null, endedAt: '2026-03-01T18:00:00+00:00' },
      { splitDayId: day.data.id, endedAt: '2026-03-02T18:00:00+00:00' },
    ])
    expect(bRefs).toEqual([{ splitDayId: null, endedAt: '2026-03-04T18:00:00+00:00' }])
  })
})

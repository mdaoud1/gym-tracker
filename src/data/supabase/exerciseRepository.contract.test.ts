import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseExerciseRepository } from './supabaseExerciseRepository.ts'
import type { ExerciseRepository } from '../exerciseRepository.ts'

// free-exercise-db `Barbell_Squat`: UUIDv5 of the dataset id under the built-in namespace
// (scripts/seed-exercises/mapping.ts). Needs the seed to have run against the hosted project.
const SEEDED_SQUAT_ID = '72df10b9-a61d-58cc-ade2-292b37e02a9c'

describe('ExerciseRepository', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aRepo: ExerciseRepository
  let bRepo: ExerciseRepository
  let archivedCustomId: string

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aRepo = createSupabaseExerciseRepository(a.client)
    bRepo = createSupabaseExerciseRepository(b.client)
    const { data, error } = await a.client
      .from('exercises')
      .insert({
        owner_id: a.session.userId,
        name: 'Contract test: archived press',
        primary_muscles: ['chest'],
        archived_at: '2026-01-02T03:04:05+00:00',
      })
      .select('id')
      .single()
    if (error) throw new Error(`Could not create A's custom exercise: ${error.message}`)
    archivedCustomId = data.id
  })

  afterAll(async () => {
    await a.client.from('exercises').delete().eq('id', archivedCustomId)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it('lists a seeded built-in by its deterministic id', async () => {
    const squat = (await aRepo.list()).find((exercise) => exercise.id === SEEDED_SQUAT_ID)

    expect(squat).toMatchObject({
      id: SEEDED_SQUAT_ID,
      name: 'Barbell Squat',
      primaryMuscles: ['quadriceps'],
      equipment: 'barbell',
      isCompound: true,
      isBuiltIn: true,
      archivedAt: null,
    })
    expect(squat?.imageUrl).toMatch(/\/storage\/v1\/object\/public\/exercise-images\/72df10b9-a61d-58cc-ade2-292b37e02a9c\.jpg$/)
    expect(squat?.instructions).toMatch(/^This exercise is best performed inside a squat rack/)
  })

  it("lists the user's own custom exercises, archived included, and not other users'", async () => {
    const custom = (await aRepo.list()).find((exercise) => exercise.id === archivedCustomId)
    const seenByB = (await bRepo.list()).some((exercise) => exercise.id === archivedCustomId)

    expect(custom).toEqual({
      id: archivedCustomId,
      name: 'Contract test: archived press',
      primaryMuscles: ['chest'],
      equipment: null,
      imageUrl: null,
      instructions: null,
      isCompound: false,
      isBuiltIn: false,
      archivedAt: '2026-01-02T03:04:05+00:00',
    })
    expect(seenByB).toBe(false)
  })

  it('a signed-in user cannot update or delete the seeded built-in', async () => {
    const before = (await b.client.from('exercises').select('name, archived_at').eq('id', SEEDED_SQUAT_ID)).data

    const update = await b.client.from('exercises').update({ name: 'Hijacked' }).eq('id', SEEDED_SQUAT_ID).select('id')
    const del = await b.client.from('exercises').delete().eq('id', SEEDED_SQUAT_ID).select('id')

    expect(update.data ?? []).toEqual([])
    expect(del.data ?? []).toEqual([])
    const after = await a.client.from('exercises').select('name, archived_at').eq('id', SEEDED_SQUAT_ID)
    expect(after.data).toEqual([{ name: 'Barbell Squat', archived_at: null }])
    expect(before).toEqual(after.data)
  })
})

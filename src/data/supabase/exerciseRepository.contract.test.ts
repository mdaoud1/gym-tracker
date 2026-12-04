import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newTestClient, signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseExerciseRepository } from './supabaseExerciseRepository.ts'
import type { ExerciseRepository } from '../exerciseRepository.ts'
import type { CustomExerciseInput } from '../../domain/index.ts'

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

describe('ExerciseRepository custom exercise writes', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aRepo: ExerciseRepository
  let bRepo: ExerciseRepository
  const createdIds: string[] = []

  const hackSquat: CustomExerciseInput = {
    name: '  Contract test: hack squat ',
    primaryMuscles: ['quadriceps', 'glutes'],
    equipment: 'machine',
    isCompound: true,
    instructions: 'Sit in the machine.\nPush the platform up.',
  }

  async function createAsA(input = hackSquat) {
    const result = await aRepo.createCustom(input)
    if (!result.ok) throw new Error(`A could not create a custom exercise: ${result.error}`)
    createdIds.push(result.exercise.id)
    return result.exercise
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aRepo = createSupabaseExerciseRepository(a.client)
    bRepo = createSupabaseExerciseRepository(b.client)
  })

  afterAll(async () => {
    if (createdIds.length > 0) await a.client.from('exercises').delete().in('id', createdIds)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it('creates a custom exercise, saved as validated, and lists it as the user’s own', async () => {
    const created = await createAsA()

    const expected = {
      id: created.id,
      name: 'Contract test: hack squat',
      primaryMuscles: ['quadriceps', 'glutes'],
      equipment: 'machine',
      imageUrl: null,
      instructions: 'Sit in the machine.\nPush the platform up.',
      isCompound: true,
      isBuiltIn: false,
      archivedAt: null,
    }
    expect(created).toEqual(expected)
    expect((await aRepo.list()).find((exercise) => exercise.id === created.id)).toEqual(expected)
  })

  it('updates every field of the user’s own custom exercise', async () => {
    const created = await createAsA()

    const result = await aRepo.updateCustom(created.id, {
      name: 'Contract test: pendulum squat ',
      primaryMuscles: ['quadriceps'],
      equipment: null,
      isCompound: false,
      instructions: '  ',
    })

    const expected = {
      ...created,
      name: 'Contract test: pendulum squat',
      primaryMuscles: ['quadriceps'],
      equipment: null,
      isCompound: false,
      instructions: null,
    }
    expect(result).toEqual({ ok: true, exercise: expected })
    expect((await aRepo.list()).find((exercise) => exercise.id === created.id)).toEqual(expected)
  })

  it('archives the user’s own custom exercise, which list() still returns', async () => {
    const created = await createAsA()

    const result = await aRepo.archive(created.id)

    expect(result.ok && result.exercise).toEqual({ ...created, archivedAt: expect.any(String) })
    const archivedAt = result.ok ? result.exercise.archivedAt : null
    expect(Number.isNaN(Date.parse(archivedAt ?? ''))).toBe(false)
    expect((await aRepo.list()).find((exercise) => exercise.id === created.id)).toEqual(result.ok && result.exercise)
  })

  it('archiving an already archived exercise keeps its original archived time', async () => {
    const created = await createAsA()
    const first = await aRepo.archive(created.id)

    const second = await aRepo.archive(created.id)

    expect(first.ok).toBe(true)
    expect(second).toEqual(first)
  })

  it("B can't read, update or archive A's custom exercise", async () => {
    const created = await createAsA()

    const seenByB = (await bRepo.list()).some((exercise) => exercise.id === created.id)
    const update = await bRepo.updateCustom(created.id, { ...hackSquat, name: 'Hijacked' })
    const archive = await bRepo.archive(created.id)

    expect(seenByB).toBe(false)
    expect(update).toEqual({ ok: false, error: 'not-found' })
    expect(archive).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.list()).find((exercise) => exercise.id === created.id)).toEqual(created)
  })

  it('updating or archiving a built-in fails with not-found and leaves it unchanged', async () => {
    const update = await aRepo.updateCustom(SEEDED_SQUAT_ID, { ...hackSquat, name: 'Hijacked' })
    const archive = await aRepo.archive(SEEDED_SQUAT_ID)

    expect(update).toEqual({ ok: false, error: 'not-found' })
    expect(archive).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.list()).find((exercise) => exercise.id === SEEDED_SQUAT_ID)).toMatchObject({
      name: 'Barbell Squat',
      archivedAt: null,
    })
  })

  it('duplicates a built-in into an editable custom copy, leaving the built-in unchanged', async () => {
    const builtInBefore = (await aRepo.list()).find((exercise) => exercise.id === SEEDED_SQUAT_ID)

    const result = await aRepo.duplicate(SEEDED_SQUAT_ID)
    if (result.ok) createdIds.push(result.exercise.id)

    if (!builtInBefore) throw new Error('The seeded squat is missing')
    const expected = {
      ...builtInBefore,
      id: expect.any(String),
      name: 'Barbell Squat (copy)',
      isBuiltIn: false,
      archivedAt: null,
    }
    expect(result).toEqual({ ok: true, exercise: expected })
    const copyId = result.ok ? result.exercise.id : ''
    expect(copyId).not.toBe(SEEDED_SQUAT_ID)
    const after = await aRepo.list()
    expect(after.find((exercise) => exercise.id === copyId)).toEqual(expected)
    expect(after.find((exercise) => exercise.id === SEEDED_SQUAT_ID)).toEqual(builtInBefore)
    expect(await aRepo.updateCustom(copyId, { ...hackSquat, name: 'Contract test: renamed copy' })).toMatchObject({
      ok: true,
    })
  })

  it("duplicating a missing exercise or a custom fails with not-found", async () => {
    const custom = await createAsA()

    expect(await aRepo.duplicate('00000000-0000-4000-8000-000000000000')).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.duplicate('not-a-uuid')).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.duplicate(custom.id)).toEqual({ ok: false, error: 'not-found' })
  })

  it.each(['00000000-0000-4000-8000-000000000000', 'not-a-uuid'])(
    'updating or archiving a missing exercise (%s) fails with not-found',
    async (id) => {
      expect(await aRepo.updateCustom(id, hackSquat)).toEqual({ ok: false, error: 'not-found' })
      expect(await aRepo.archive(id)).toEqual({ ok: false, error: 'not-found' })
    },
  )

  it('rejects input the domain rules reject, without saving anything', async () => {
    const created = await createAsA()
    const before = await aRepo.list()

    const create = await aRepo.createCustom({ ...hackSquat, name: '   ' })
    const update = await aRepo.updateCustom(created.id, { ...hackSquat, primaryMuscles: [] })

    expect(create).toEqual({ ok: false, error: 'invalid-input' })
    expect(update).toEqual({ ok: false, error: 'invalid-input' })
    expect(await aRepo.list()).toEqual(before)
  })

  it('every write fails with not-signed-in when signed out', async () => {
    const created = await createAsA()
    const signedOutRepo = createSupabaseExerciseRepository(newTestClient())

    expect(await signedOutRepo.createCustom(hackSquat)).toEqual({ ok: false, error: 'not-signed-in' })
    expect(await signedOutRepo.updateCustom(created.id, hackSquat)).toEqual({ ok: false, error: 'not-signed-in' })
    expect(await signedOutRepo.archive(created.id)).toEqual({ ok: false, error: 'not-signed-in' })
    expect(await signedOutRepo.duplicate(SEEDED_SQUAT_ID)).toEqual({ ok: false, error: 'not-signed-in' })
  })
})

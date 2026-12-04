import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { GymSupabaseClient } from './client.ts'
import { newTestClient, signInAs, type SignedInTestUser } from './contractTestClients.ts'

type SplitTree = { splitId: string; dayId: string; dayExerciseId: string }

/** Creates an inactive split with one split day listing one exercise, owned by the signed-in user. */
async function createSplitTree(user: SignedInTestUser, exerciseId: string, name: string): Promise<SplitTree> {
  const split = await user.client
    .from('splits')
    .insert({ user_id: user.session.userId, name, is_active: false })
    .select('id')
    .single()
  if (split.error) throw new Error(`Could not create split: ${split.error.message}`)
  const day = await user.client
    .from('split_days')
    .insert({ split_id: split.data.id, name: 'Push', position: 0 })
    .select('id')
    .single()
  if (day.error) throw new Error(`Could not create split day: ${day.error.message}`)
  const dayExercise = await user.client
    .from('split_day_exercises')
    .insert({ split_day_id: day.data.id, exercise_id: exerciseId, position: 0, target_sets: 3, target_reps: 8 })
    .select('id')
    .single()
  if (dayExercise.error) throw new Error(`Could not create split day exercise: ${dayExercise.error.message}`)
  return { splitId: split.data.id, dayId: day.data.id, dayExerciseId: dayExercise.data.id }
}

async function createCustomExercise(user: SignedInTestUser, name: string): Promise<string> {
  const { data, error } = await user.client
    .from('exercises')
    .insert({ owner_id: user.session.userId, name })
    .select('id')
    .single()
  if (error) throw new Error(`Could not create custom exercise: ${error.message}`)
  return data.id
}

/** Removes everything a test user created here: splits first (cascading to their children), then exercises. */
async function cleanUp(client: GymSupabaseClient, splitIds: string[], exerciseIds: string[]): Promise<void> {
  if (splitIds.length > 0) await client.from('splits').delete().in('id', splitIds)
  if (exerciseIds.length > 0) await client.from('exercises').delete().in('id', exerciseIds)
}

describe('splits, split days and split day exercises', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aExerciseId: string
  let aTree: SplitTree
  const aSplitIds: string[] = []
  const aExerciseIds: string[] = []
  const bSplitIds: string[] = []
  const bExerciseIds: string[] = []

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aExerciseId = await createCustomExercise(a, 'Contract test: A bench')
    aExerciseIds.push(aExerciseId)
    aTree = await createSplitTree(a, aExerciseId, 'Contract test: A split')
    aSplitIds.push(aTree.splitId)
  })

  afterAll(async () => {
    await cleanUp(b.client, bSplitIds, bExerciseIds)
    await cleanUp(a.client, aSplitIds, aExerciseIds)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it("B cannot read A's split, split day or split day exercise", async () => {
    const split = await b.client.from('splits').select('id').eq('id', aTree.splitId)
    const day = await b.client.from('split_days').select('id').eq('id', aTree.dayId)
    const dayExercise = await b.client.from('split_day_exercises').select('id').eq('id', aTree.dayExerciseId)

    expect([split.error, day.error, dayExercise.error]).toEqual([null, null, null])
    expect([split.data, day.data, dayExercise.data]).toEqual([[], [], []])
  })

  it("B cannot update or delete A's split, split day or split day exercise", async () => {
    const results = await Promise.all([
      b.client.from('splits').update({ name: 'Hijacked' }).eq('id', aTree.splitId).select('id'),
      b.client.from('split_days').update({ name: 'Hijacked' }).eq('id', aTree.dayId).select('id'),
      b.client.from('split_day_exercises').update({ target_reps: 99 }).eq('id', aTree.dayExerciseId).select('id'),
      b.client.from('split_day_exercises').delete().eq('id', aTree.dayExerciseId).select('id'),
      b.client.from('split_days').delete().eq('id', aTree.dayId).select('id'),
      b.client.from('splits').delete().eq('id', aTree.splitId).select('id'),
    ])

    expect(results.map((r) => r.data ?? [])).toEqual([[], [], [], [], [], []])
    const split = await a.client.from('splits').select('name').eq('id', aTree.splitId)
    const day = await a.client.from('split_days').select('name').eq('id', aTree.dayId)
    const dayExercise = await a.client.from('split_day_exercises').select('target_reps').eq('id', aTree.dayExerciseId)
    expect(split.data).toEqual([{ name: 'Contract test: A split' }])
    expect(day.data).toEqual([{ name: 'Push' }])
    expect(dayExercise.data).toEqual([{ target_reps: 8 }])
  })

  it("B cannot add a split day to A's split or an exercise to A's split day", async () => {
    const day = await b.client.from('split_days').insert({ split_id: aTree.splitId, name: 'Planted', position: 1 })
    const bExerciseId = await createCustomExercise(b, 'Contract test: B row')
    bExerciseIds.push(bExerciseId)
    const dayExercise = await b.client
      .from('split_day_exercises')
      .insert({ split_day_id: aTree.dayId, exercise_id: bExerciseId, position: 1, target_sets: 1, target_reps: 1 })

    expect(day.error).not.toBeNull()
    expect(dayExercise.error).not.toBeNull()
    const aDays = await a.client.from('split_days').select('id').eq('split_id', aTree.splitId)
    expect(aDays.data).toEqual([{ id: aTree.dayId }])
  })

  it("B cannot reference A's custom exercise from B's split day", async () => {
    const bExerciseId = await createCustomExercise(b, 'Contract test: B press')
    bExerciseIds.push(bExerciseId)
    const bTree = await createSplitTree(b, bExerciseId, 'Contract test: B split')
    bSplitIds.push(bTree.splitId)

    const insert = await b.client
      .from('split_day_exercises')
      .insert({ split_day_id: bTree.dayId, exercise_id: aExerciseId, position: 1, target_sets: 3, target_reps: 8 })
    const update = await b.client
      .from('split_day_exercises')
      .update({ exercise_id: aExerciseId })
      .eq('id', bTree.dayExerciseId)

    expect(insert.error).not.toBeNull()
    expect(update.error).not.toBeNull()
    const bRows = await b.client.from('split_day_exercises').select('exercise_id').eq('split_day_id', bTree.dayId)
    expect(bRows.data).toEqual([{ exercise_id: bExerciseId }])
  })

  it('a user can have several splits but a second active split is rejected', async () => {
    const first = await createSplitTree(a, aExerciseId, 'Contract test: A first active')
    aSplitIds.push(first.splitId)
    const second = await createSplitTree(a, aExerciseId, 'Contract test: A second active')
    aSplitIds.push(second.splitId)
    // Leave A's real active split (if any) untouched: only proceed when A has none.
    const existingActive = await a.client.from('splits').select('id').eq('is_active', true)
    expect(existingActive.data).toEqual([])

    const activateFirst = await a.client.from('splits').update({ is_active: true }).eq('id', first.splitId)
    const activateSecond = await a.client.from('splits').update({ is_active: true }).eq('id', second.splitId)

    expect(activateFirst.error).toBeNull()
    expect(activateSecond.error).not.toBeNull()
    const active = await a.client.from('splits').select('id').eq('is_active', true)
    expect(active.data).toEqual([{ id: first.splitId }])
  })

  it('deleting a split removes its split days and their exercise lists', async () => {
    const tree = await createSplitTree(a, aExerciseId, 'Contract test: A doomed split')
    aSplitIds.push(tree.splitId)

    const { error } = await a.client.from('splits').delete().eq('id', tree.splitId)

    expect(error).toBeNull()
    const days = await a.client.from('split_days').select('id').eq('id', tree.dayId)
    const dayExercises = await a.client.from('split_day_exercises').select('id').eq('id', tree.dayExerciseId)
    expect([days.data, dayExercises.data]).toEqual([[], []])
  })

  it('deleting an exercise that a split day uses is refused', async () => {
    const { error } = await a.client.from('exercises').delete().eq('id', aExerciseId)

    expect(error).not.toBeNull()
    const after = await a.client.from('exercises').select('id').eq('id', aExerciseId)
    expect(after.data).toEqual([{ id: aExerciseId }])
  })

  it('a signed-out client cannot read any split, split day or split day exercise', async () => {
    const client = newTestClient()

    const results = await Promise.all([
      client.from('splits').select('id'),
      client.from('split_days').select('id'),
      client.from('split_day_exercises').select('id'),
    ])

    expect(results.map((r) => r.data ?? [])).toEqual([[], [], []])
  })
})

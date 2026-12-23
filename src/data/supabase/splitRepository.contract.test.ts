import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseSplitRepository } from './supabaseSplitRepository.ts'
import type { Split, SplitDay, SplitDayExercise, SplitRepository } from '../splitRepository.ts'

// free-exercise-db `Barbell_Squat` by its deterministic id. Needs the seed to have run against the hosted project.
const SEEDED_SQUAT_ID = '72df10b9-a61d-58cc-ade2-292b37e02a9c'

describe('SplitRepository', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aRepo: SplitRepository
  let bRepo: SplitRepository
  const aSplitIds: string[] = []
  const aExerciseIds: string[] = []
  const aWorkoutIds: string[] = []

  async function createSplit(name: string): Promise<Split> {
    const result = await aRepo.create(name)
    if (!result.ok) throw new Error(`A could not create split ${name}: ${result.error}`)
    aSplitIds.push(result.split.id)
    return result.split
  }

  async function addSplitDay(splitId: string, name: string): Promise<SplitDay> {
    const result = await aRepo.addSplitDay(splitId, name)
    if (!result.ok) throw new Error(`A could not add split day ${name}: ${result.error}`)
    return result.splitDay
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aRepo = createSupabaseSplitRepository(a.client)
    bRepo = createSupabaseSplitRepository(b.client)
    // "First split becomes active" needs A to start with no splits; earlier contract tests clean up theirs.
    expect(await aRepo.list()).toEqual([])
  })

  afterAll(async () => {
    if (aWorkoutIds.length > 0) await a.client.from('workouts').delete().in('id', aWorkoutIds)
    if (aSplitIds.length > 0) await a.client.from('splits').delete().in('id', aSplitIds)
    if (aExerciseIds.length > 0) await a.client.from('exercises').delete().in('id', aExerciseIds)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it("the user's first split becomes active; later ones don't", async () => {
    const first = await createSplit('Contract test: PPL')
    const second = await createSplit('Contract test: Arnold')

    expect(first).toEqual({ id: first.id, name: 'Contract test: PPL', isActive: true, days: [] })
    expect(second).toEqual({ id: second.id, name: 'Contract test: Arnold', isActive: false, days: [] })
    const listed = await aRepo.list()
    expect(listed.map(({ id, isActive }) => ({ id, isActive }))).toEqual([
      { id: second.id, isActive: false },
      { id: first.id, isActive: true },
    ])
  })

  it('lists a split as a tree: split days by position, their exercises by position with name and archived flag', async () => {
    const split = await createSplit('Contract test: tree')
    const exercises = await a.client
      .from('exercises')
      .insert([
        { owner_id: a.session.userId, name: 'Contract test: bench', primary_muscles: ['chest'] },
        { owner_id: a.session.userId, name: 'Contract test: old fly', primary_muscles: ['chest'], archived_at: '2026-01-01T00:00:00+00:00' },
      ])
      .select('id, name')
    if (exercises.error) throw new Error(exercises.error.message)
    const bench = exercises.data.find((e) => e.name === 'Contract test: bench')!.id
    const fly = exercises.data.find((e) => e.name === 'Contract test: old fly')!.id
    aExerciseIds.push(bench, fly)
    // Inserted out of order, so the result proves sorting by position.
    const days = await a.client
      .from('split_days')
      .insert([
        { split_id: split.id, name: 'Pull', position: 1 },
        { split_id: split.id, name: 'Push', position: 0 },
      ])
      .select('id, name')
    if (days.error) throw new Error(days.error.message)
    const push = days.data.find((d) => d.name === 'Push')!.id
    const pull = days.data.find((d) => d.name === 'Pull')!.id
    const items = await a.client
      .from('split_day_exercises')
      .insert([
        { split_day_id: push, exercise_id: fly, position: 1, target_sets: 2, target_reps: 15 },
        { split_day_id: push, exercise_id: bench, position: 0, target_sets: 5, target_reps: 5 },
      ])
      .select('id, exercise_id')
    if (items.error) throw new Error(items.error.message)
    const benchItem = items.data.find((i) => i.exercise_id === bench)!.id
    const flyItem = items.data.find((i) => i.exercise_id === fly)!.id

    const listed = (await aRepo.list()).find((s) => s.id === split.id)

    expect(listed).toEqual({
      id: split.id,
      name: 'Contract test: tree',
      isActive: false,
      days: [
        {
          id: push,
          name: 'Push',
          position: 0,
          exercises: [
            { id: benchItem, exerciseId: bench, exerciseName: 'Contract test: bench', exerciseArchived: false, position: 0, targetSets: 5, targetReps: 5 },
            { id: flyItem, exerciseId: fly, exerciseName: 'Contract test: old fly', exerciseArchived: true, position: 1, targetSets: 2, targetReps: 15 },
          ],
        },
        { id: pull, name: 'Pull', position: 1, exercises: [] },
      ],
    })
  })

  it('renames a split, trimming the name; a blank name is invalid input', async () => {
    const split = await createSplit('Contract test: Bro')

    const renamed = await aRepo.rename(split.id, '  Contract test: Bro split  ')
    const blank = await aRepo.rename(split.id, '   ')

    expect(renamed).toEqual({ ok: true })
    expect(blank).toEqual({ ok: false, error: 'invalid-input' })
    expect((await aRepo.list()).find((s) => s.id === split.id)?.name).toBe('Contract test: Bro split')
  })

  it('deletes a split; deleting it again is not found', async () => {
    const split = await createSplit('Contract test: doomed')

    const deleted = await aRepo.delete(split.id)
    const again = await aRepo.delete(split.id)

    expect(deleted).toEqual({ ok: true })
    expect(again).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.list()).some((s) => s.id === split.id)).toBe(false)
  })

  // Needs migration 20261205010000_add_set_active_split.sql pushed to the hosted project.
  it('setActive makes the given split the only active one, swapping in one step', async () => {
    const upper = await createSplit('Contract test: upper/lower')
    const full = await createSplit('Contract test: full body')

    const first = await aRepo.setActive(upper.id)
    const activeAfterFirst = (await aRepo.list()).filter((s) => s.isActive).map((s) => s.id)
    const second = await aRepo.setActive(full.id)
    const activeAfterSecond = (await aRepo.list()).filter((s) => s.isActive).map((s) => s.id)

    expect([first, second]).toEqual([{ ok: true }, { ok: true }])
    expect(activeAfterFirst).toEqual([upper.id])
    expect(activeAfterSecond).toEqual([full.id])
  })

  // Needs migration 20261205010000_add_set_active_split.sql pushed to the hosted project.
  it('setActive(null) leaves no split active', async () => {
    const split = await createSplit('Contract test: between plans')
    const activated = await aRepo.setActive(split.id)

    const cleared = await aRepo.setActive(null)

    expect([activated, cleared]).toEqual([{ ok: true }, { ok: true }])
    expect((await aRepo.list()).filter((s) => s.isActive)).toEqual([])
  })

  it("B cannot read, rename or delete A's split", async () => {
    const split = await createSplit('Contract test: A private')

    const seenByB = (await bRepo.list()).some((s) => s.id === split.id)
    const renamed = await bRepo.rename(split.id, 'Hijacked')
    const deleted = await bRepo.delete(split.id)

    expect(seenByB).toBe(false)
    expect([renamed, deleted]).toEqual([
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
    ])
    expect((await aRepo.list()).find((s) => s.id === split.id)?.name).toBe('Contract test: A private')
  })

  it('adds split days at the end of the rotation, trimming the name; a blank name is invalid input', async () => {
    const split = await createSplit('Contract test: days')

    const push = await aRepo.addSplitDay(split.id, '  Push ')
    const pull = await aRepo.addSplitDay(split.id, 'Pull')
    const blank = await aRepo.addSplitDay(split.id, '  ')

    if (!push.ok || !pull.ok) throw new Error('A could not add split days')
    expect(push.splitDay).toEqual({ id: push.splitDay.id, name: 'Push', position: 0, exercises: [] })
    expect(pull.splitDay).toEqual({ id: pull.splitDay.id, name: 'Pull', position: 1, exercises: [] })
    expect(blank).toEqual({ ok: false, error: 'invalid-input' })
    expect((await aRepo.list()).find((s) => s.id === split.id)?.days.map((d) => d.name)).toEqual(['Push', 'Pull'])
  })

  it('renames a split day, trimming the name; a blank name is invalid input', async () => {
    const split = await createSplit('Contract test: rename day')
    const day = await addSplitDay(split.id, 'Psuh')

    const renamed = await aRepo.renameSplitDay(day.id, ' Push  ')
    const blank = await aRepo.renameSplitDay(day.id, '')

    expect(renamed).toEqual({ ok: true })
    expect(blank).toEqual({ ok: false, error: 'invalid-input' })
    expect((await aRepo.list()).find((s) => s.id === split.id)?.days.map((d) => d.name)).toEqual(['Push'])
  })

  it('reorders split days into the requested order, renumbering positions from 0', async () => {
    const split = await createSplit('Contract test: reorder days')
    const push = await addSplitDay(split.id, 'Push')
    const pull = await addSplitDay(split.id, 'Pull')
    const legs = await addSplitDay(split.id, 'Legs')

    const result = await aRepo.reorderSplitDays(split.id, [legs.id, push.id, pull.id])

    expect(result).toEqual({ ok: true })
    const days = (await aRepo.list()).find((s) => s.id === split.id)?.days
    expect(days?.map(({ id, name, position }) => ({ id, name, position }))).toEqual([
      { id: legs.id, name: 'Legs', position: 0 },
      { id: push.id, name: 'Push', position: 1 },
      { id: pull.id, name: 'Pull', position: 2 },
    ])
  })

  it("rejects a reorder that isn't exactly the split's current split days, changing nothing", async () => {
    const split = await createSplit('Contract test: stale reorder')
    const push = await addSplitDay(split.id, 'Push')
    const pull = await addSplitDay(split.id, 'Pull')
    const other = await createSplit('Contract test: other split')
    const elsewhere = await addSplitDay(other.id, 'Elsewhere')

    const missing = await aRepo.reorderSplitDays(split.id, [pull.id])
    const foreign = await aRepo.reorderSplitDays(split.id, [pull.id, push.id, elsewhere.id])
    const repeated = await aRepo.reorderSplitDays(split.id, [pull.id, pull.id])

    expect([missing, foreign, repeated]).toEqual([
      { ok: false, error: 'invalid-input' },
      { ok: false, error: 'invalid-input' },
      { ok: false, error: 'invalid-input' },
    ])
    const listed = await aRepo.list()
    expect(listed.find((s) => s.id === split.id)?.days.map((d) => d.name)).toEqual(['Push', 'Pull'])
    expect(listed.find((s) => s.id === other.id)?.days.map((d) => d.name)).toEqual(['Elsewhere'])
  })

  it('deletes a split day without renumbering the rest; a finished workout from it stays with no split day', async () => {
    const split = await createSplit('Contract test: delete day')
    const push = await addSplitDay(split.id, 'Push')
    const pull = await addSplitDay(split.id, 'Pull')
    const legs = await addSplitDay(split.id, 'Legs')
    // No WorkoutRepository write yet (phase 4): insert a finished workout directly, both times from one clock.
    const workout = await a.client
      .from('workouts')
      .insert({
        user_id: a.session.userId,
        split_day_id: pull.id,
        started_at: '2026-01-01T10:00:00+00:00',
        ended_at: '2026-01-01T11:00:00+00:00',
      })
      .select('id')
      .single()
    if (workout.error) throw new Error(workout.error.message)
    aWorkoutIds.push(workout.data.id)

    const deleted = await aRepo.deleteSplitDay(pull.id)
    const again = await aRepo.deleteSplitDay(pull.id)

    expect([deleted, again]).toEqual([{ ok: true }, { ok: false, error: 'not-found' }])
    const days = (await aRepo.list()).find((s) => s.id === split.id)?.days
    expect(days?.map(({ id, position }) => ({ id, position }))).toEqual([
      { id: push.id, position: 0 },
      { id: legs.id, position: 2 },
    ])
    const kept = await a.client.from('workouts').select('id, split_day_id').eq('id', workout.data.id)
    expect(kept.data).toEqual([{ id: workout.data.id, split_day_id: null }])
  })

  it("B cannot add to, rename, reorder or delete A's split days", async () => {
    const split = await createSplit('Contract test: A days private')
    const push = await addSplitDay(split.id, 'Push')
    const pull = await addSplitDay(split.id, 'Pull')

    const added = await bRepo.addSplitDay(split.id, 'Intruder')
    const renamed = await bRepo.renameSplitDay(push.id, 'Renamed by B')
    const reordered = await bRepo.reorderSplitDays(split.id, [pull.id, push.id])
    const deleted = await bRepo.deleteSplitDay(push.id)

    expect([added, renamed, reordered, deleted]).toEqual([
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
    ])
    const days = (await aRepo.list()).find((s) => s.id === split.id)?.days
    expect(days?.map(({ id, name, position }) => ({ id, name, position }))).toEqual([
      { id: push.id, name: 'Push', position: 0 },
      { id: pull.id, name: 'Pull', position: 1 },
    ])
  })

  async function createCustomExercise(name: string, archived = false): Promise<string> {
    const { data, error } = await a.client
      .from('exercises')
      .insert({
        owner_id: a.session.userId,
        name,
        primary_muscles: ['chest'],
        archived_at: archived ? '2026-01-01T00:00:00+00:00' : null,
      })
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    aExerciseIds.push(data.id)
    return data.id
  }

  async function addExercise(splitDayId: string, exerciseId: string): Promise<SplitDayExercise> {
    const result = await aRepo.addSplitDayExercise(splitDayId, exerciseId)
    if (!result.ok) throw new Error(`A could not add exercise to split day: ${result.error}`)
    return result.splitDayExercise
  }

  async function exercisesOf(splitId: string, splitDayId: string): Promise<SplitDayExercise[] | undefined> {
    return (await aRepo.list()).find((s) => s.id === splitId)?.days.find((d) => d.id === splitDayId)?.exercises
  }

  it('adds exercises at the end of a split day with the default 3 × 10 targets, built-ins included', async () => {
    const split = await createSplit('Contract test: add exercises')
    const push = await addSplitDay(split.id, 'Push')
    const fly = await createCustomExercise('Contract test: cable fly')

    const first = await aRepo.addSplitDayExercise(push.id, SEEDED_SQUAT_ID)
    const second = await aRepo.addSplitDayExercise(push.id, fly)

    if (!first.ok || !second.ok) throw new Error('A could not add exercises')
    expect(first.splitDayExercise).toEqual({
      id: first.splitDayExercise.id,
      exerciseId: SEEDED_SQUAT_ID,
      exerciseName: 'Barbell Squat',
      exerciseArchived: false,
      position: 0,
      targetSets: 3,
      targetReps: 10,
    })
    expect(second.splitDayExercise).toEqual({
      id: second.splitDayExercise.id,
      exerciseId: fly,
      exerciseName: 'Contract test: cable fly',
      exerciseArchived: false,
      position: 1,
      targetSets: 3,
      targetReps: 10,
    })
    expect(await exercisesOf(split.id, push.id)).toEqual([first.splitDayExercise, second.splitDayExercise])
  })

  it('updates target sets × reps; targets outside 1..99 or not whole are invalid input, changing nothing', async () => {
    const split = await createSplit('Contract test: targets')
    const legs = await addSplitDay(split.id, 'Legs')
    const item = await addExercise(legs.id, await createCustomExercise('Contract test: hack squat'))

    const updated = await aRepo.updateSplitDayExerciseTargets(item.id, { targetSets: 5, targetReps: 5 })
    const zero = await aRepo.updateSplitDayExerciseTargets(item.id, { targetSets: 0, targetReps: 5 })
    const fraction = await aRepo.updateSplitDayExerciseTargets(item.id, { targetSets: 4, targetReps: 7.5 })
    const tooMany = await aRepo.updateSplitDayExerciseTargets(item.id, { targetSets: 100, targetReps: 5 })

    expect([updated, zero, fraction, tooMany]).toEqual([
      { ok: true },
      { ok: false, error: 'invalid-input' },
      { ok: false, error: 'invalid-input' },
      { ok: false, error: 'invalid-input' },
    ])
    expect((await exercisesOf(split.id, legs.id))?.map(({ targetSets, targetReps }) => ({ targetSets, targetReps }))).toEqual([
      { targetSets: 5, targetReps: 5 },
    ])
  })

  it('removes an exercise from a split day without renumbering the rest; removing it again is not found', async () => {
    const split = await createSplit('Contract test: remove exercise')
    const pull = await addSplitDay(split.id, 'Pull')
    const row = await addExercise(pull.id, await createCustomExercise('Contract test: row'))
    const curl = await addExercise(pull.id, await createCustomExercise('Contract test: curl'))
    const shrug = await addExercise(pull.id, await createCustomExercise('Contract test: shrug'))

    const removed = await aRepo.removeSplitDayExercise(curl.id)
    const again = await aRepo.removeSplitDayExercise(curl.id)

    expect([removed, again]).toEqual([{ ok: true }, { ok: false, error: 'not-found' }])
    expect((await exercisesOf(split.id, pull.id))?.map(({ id, position }) => ({ id, position }))).toEqual([
      { id: row.id, position: 0 },
      { id: shrug.id, position: 2 },
    ])
  })

  it('reorders a split day’s exercises into the requested order, renumbering positions from 0', async () => {
    const split = await createSplit('Contract test: reorder exercises')
    const push = await addSplitDay(split.id, 'Push')
    const bench = await addExercise(push.id, await createCustomExercise('Contract test: press'))
    const fly = await addExercise(push.id, await createCustomExercise('Contract test: fly'))
    const dip = await addExercise(push.id, await createCustomExercise('Contract test: dip'))
    await aRepo.updateSplitDayExerciseTargets(fly.id, { targetSets: 2, targetReps: 15 })

    const result = await aRepo.reorderSplitDayExercises(push.id, [dip.id, bench.id, fly.id])

    expect(result).toEqual({ ok: true })
    expect((await exercisesOf(split.id, push.id))?.map(({ id, position, targetSets, targetReps }) => ({ id, position, targetSets, targetReps }))).toEqual([
      { id: dip.id, position: 0, targetSets: 3, targetReps: 10 },
      { id: bench.id, position: 1, targetSets: 3, targetReps: 10 },
      { id: fly.id, position: 2, targetSets: 2, targetReps: 15 },
    ])
  })

  it("rejects a reorder that isn't exactly the split day's current exercises, changing nothing", async () => {
    const split = await createSplit('Contract test: stale exercise reorder')
    const push = await addSplitDay(split.id, 'Push')
    const pull = await addSplitDay(split.id, 'Pull')
    const press = await addExercise(push.id, await createCustomExercise('Contract test: ohp'))
    const raise = await addExercise(push.id, await createCustomExercise('Contract test: raise'))
    const row = await addExercise(pull.id, await createCustomExercise('Contract test: pendlay'))

    const missing = await aRepo.reorderSplitDayExercises(push.id, [raise.id])
    const foreign = await aRepo.reorderSplitDayExercises(push.id, [raise.id, press.id, row.id])
    const repeated = await aRepo.reorderSplitDayExercises(push.id, [raise.id, raise.id])

    expect([missing, foreign, repeated]).toEqual([
      { ok: false, error: 'invalid-input' },
      { ok: false, error: 'invalid-input' },
      { ok: false, error: 'invalid-input' },
    ])
    expect((await exercisesOf(split.id, push.id))?.map((e) => e.id)).toEqual([press.id, raise.id])
    expect((await exercisesOf(split.id, pull.id))?.map((e) => e.id)).toEqual([row.id])
  })

  it("replaces a split day's exercises with a workout's, keeping rows and targets already there", async () => {
    const split = await createSplit('Contract test: replace exercises')
    const push = await addSplitDay(split.id, 'Push')
    const benchId = await createCustomExercise('Contract test: replace bench')
    const flyId = await createCustomExercise('Contract test: replace fly')
    const bench = await addExercise(push.id, benchId)
    await addExercise(push.id, flyId)
    const plan = (exerciseId: string) => ({ exerciseId, targetSets: null, targetReps: null })

    const foreign = await bRepo.replaceSplitDayExercises(push.id, [plan(SEEDED_SQUAT_ID)])
    const empty = await aRepo.replaceSplitDayExercises(push.id, [])
    const result = await aRepo.replaceSplitDayExercises(push.id, [plan(SEEDED_SQUAT_ID), plan(benchId)])

    expect(foreign).toEqual({ ok: false, error: 'not-found' })
    expect(empty).toEqual({ ok: false, error: 'invalid-input' })
    if (!result.ok) throw new Error(result.error)
    expect(result.exercises.map((e) => e.exerciseId)).toEqual([SEEDED_SQUAT_ID, benchId])
    expect(result.exercises[1]).toEqual({ ...bench, position: 1 })
    expect(await exercisesOf(split.id, push.id)).toEqual(result.exercises)
  })

  it('keeps an archived custom exercise on a split day, listed with its archived flag', async () => {
    const split = await createSplit('Contract test: archived on day')
    const arms = await addSplitDay(split.id, 'Arms')
    const exerciseId = await createCustomExercise('Contract test: preacher curl')
    const item = await addExercise(arms.id, exerciseId)

    const archived = await a.client.from('exercises').update({ archived_at: '2026-02-01T00:00:00+00:00' }).eq('id', exerciseId)
    if (archived.error) throw new Error(archived.error.message)

    expect(await exercisesOf(split.id, arms.id)).toEqual([{ ...item, exerciseArchived: true }])
  })

  it('adding an exercise the user cannot read is not found', async () => {
    const split = await createSplit('Contract test: foreign exercise')
    const push = await addSplitDay(split.id, 'Push')
    const bCustom = await b.client
      .from('exercises')
      .insert({ owner_id: b.session.userId, name: 'Contract test: B secret', primary_muscles: ['chest'] })
      .select('id')
      .single()
    if (bCustom.error) throw new Error(bCustom.error.message)

    try {
      const result = await aRepo.addSplitDayExercise(push.id, bCustom.data.id)
      const missing = await aRepo.addSplitDayExercise(push.id, '00000000-0000-0000-0000-000000000000')

      expect([result, missing]).toEqual([
        { ok: false, error: 'not-found' },
        { ok: false, error: 'not-found' },
      ])
      expect(await exercisesOf(split.id, push.id)).toEqual([])
    } finally {
      await b.client.from('exercises').delete().eq('id', bCustom.data.id)
    }
  })

  it("B cannot add to, change, reorder or remove A's split day exercises", async () => {
    const split = await createSplit('Contract test: A exercises private')
    const push = await addSplitDay(split.id, 'Push')
    const press = await addExercise(push.id, await createCustomExercise('Contract test: A press'))
    const fly = await addExercise(push.id, await createCustomExercise('Contract test: A fly'))

    const added = await bRepo.addSplitDayExercise(push.id, SEEDED_SQUAT_ID)
    const updated = await bRepo.updateSplitDayExerciseTargets(press.id, { targetSets: 9, targetReps: 9 })
    const reordered = await bRepo.reorderSplitDayExercises(push.id, [fly.id, press.id])
    const removed = await bRepo.removeSplitDayExercise(press.id)

    expect([added, updated, reordered, removed]).toEqual([
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
      { ok: false, error: 'not-found' },
    ])
    expect(await exercisesOf(split.id, push.id)).toEqual([press, fly])
  })

  // Needs migration 20261205010000_add_set_active_split.sql pushed to the hosted project.
  it("B cannot activate A's split", async () => {
    const split = await createSplit('Contract test: A not yours')
    const activeBefore = (await aRepo.list()).filter((s) => s.isActive).map((s) => s.id)

    const result = await bRepo.setActive(split.id)

    expect(result).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.list()).filter((s) => s.isActive).map((s) => s.id)).toEqual(activeBefore)
  })
})

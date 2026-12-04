import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseSplitRepository } from './supabaseSplitRepository.ts'
import type { Split, SplitDay, SplitRepository } from '../splitRepository.ts'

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

  // Needs migration 20261205010000_add_set_active_split.sql pushed to the hosted project.
  it("B cannot activate A's split", async () => {
    const split = await createSplit('Contract test: A not yours')
    const activeBefore = (await aRepo.list()).filter((s) => s.isActive).map((s) => s.id)

    const result = await bRepo.setActive(split.id)

    expect(result).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.list()).filter((s) => s.isActive).map((s) => s.id)).toEqual(activeBefore)
  })
})

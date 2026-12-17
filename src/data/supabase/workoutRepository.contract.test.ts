import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseWorkoutRepository } from './supabaseWorkoutRepository.ts'
import type { WorkoutRepository } from '../workoutRepository.ts'

describe('WorkoutRepository', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aRepo: WorkoutRepository
  let bRepo: WorkoutRepository
  const aSplitIds: string[] = []
  const bSplitIds: string[] = []
  const aExerciseIds: string[] = []
  const aWorkoutIds: string[] = []
  const bWorkoutIds: string[] = []

  /** Inserts a workout for the user; both timestamps come from this clock (ended_at must not precede started_at). */
  async function insertWorkout(
    user: SignedInTestUser,
    fields: {
      splitDayId?: string
      startedAt: string
      endedAt: string | null
      activeSeconds?: number
      restSeconds?: number
    },
  ): Promise<string> {
    const { data, error } = await user.client
      .from('workouts')
      .insert({
        user_id: user.session.userId,
        split_day_id: fields.splitDayId ?? null,
        started_at: fields.startedAt,
        ended_at: fields.endedAt,
        active_seconds: fields.activeSeconds ?? 0,
        rest_seconds: fields.restSeconds ?? 0,
      })
      .select('id')
      .single()
    if (error) throw new Error(`Could not create workout: ${error.message}`)
    ;(user === a ? aWorkoutIds : bWorkoutIds).push(data.id)
    return data.id
  }

  async function createCustomExercise(name: string, archived = false): Promise<string> {
    const { data, error } = await a.client
      .from('exercises')
      .insert({
        owner_id: a.session.userId,
        name,
        equipment: 'barbell',
        is_compound: true,
        archived_at: archived ? '2026-01-01T00:00:00+00:00' : null,
      })
      .select('id')
      .single()
    if (error) throw new Error(`Could not create exercise: ${error.message}`)
    aExerciseIds.push(data.id)
    return data.id
  }

  /** Creates a split with one split day holding the given exercises and targets. */
  async function createSplitDay(
    user: SignedInTestUser,
    exercises: { exerciseId: string; position: number; targetSets: number; targetReps: number }[],
  ): Promise<{ splitDayId: string; itemIds: string[] }> {
    const split = await user.client
      .from('splits')
      .insert({ user_id: user.session.userId, name: 'Contract test: start', is_active: false })
      .select('id')
      .single()
    if (split.error) throw new Error(split.error.message)
    ;(user === a ? aSplitIds : bSplitIds).push(split.data.id)
    const day = await user.client
      .from('split_days')
      .insert({ split_id: split.data.id, name: 'Push', position: 0 })
      .select('id')
      .single()
    if (day.error) throw new Error(day.error.message)
    const itemIds: string[] = []
    for (const item of exercises) {
      const row = await user.client
        .from('split_day_exercises')
        .insert({
          split_day_id: day.data.id,
          exercise_id: item.exerciseId,
          position: item.position,
          target_sets: item.targetSets,
          target_reps: item.targetReps,
        })
        .select('id')
        .single()
      if (row.error) throw new Error(row.error.message)
      itemIds.push(row.data.id)
    }
    return { splitDayId: day.data.id, itemIds }
  }

  /** Starts a workout through the repository and tracks it for clean-up. */
  async function start(repo: WorkoutRepository, splitDayId: string | null, startedAt: string) {
    const result = await repo.start(splitDayId, startedAt)
    if (result.ok) (repo === aRepo ? aWorkoutIds : bWorkoutIds).push(result.workoutId)
    return result
  }

  /** Logs `count` sets (numbered 1..count) on one of A's workout exercises; returns their ids in order. */
  async function insertSets(workoutExerciseId: string, count: number): Promise<string[]> {
    const { data, error } = await a.client
      .from('sets')
      .insert(
        Array.from({ length: count }, (_, i) => ({
          workout_exercise_id: workoutExerciseId,
          set_number: i + 1,
          weight_lb: 100 + i * 10,
          reps: 5,
          completed_at: `2026-05-01T17:0${i}:00+00:00`,
        })),
      )
      .select('id, set_number')
      .order('set_number', { ascending: true })
    if (error) throw new Error(error.message)
    return data.map((row) => row.id)
  }

  /** Starts A's workout from a new split day holding one exercise; returns the workout and workout exercise ids. */
  async function startWithOneExercise(): Promise<{ workoutId: string; workoutExerciseId: string }> {
    const bench = await createCustomExercise('Contract test: bench')
    const { splitDayId } = await createSplitDay(a, [{ exerciseId: bench, position: 0, targetSets: 3, targetReps: 5 }])
    const result = await start(aRepo, splitDayId, '2026-05-01T17:00:00+00:00')
    if (!result.ok) throw new Error(`start failed: ${result.error}`)
    const workoutExerciseId = (await aRepo.get(result.workoutId))?.exercises[0]?.id
    if (!workoutExerciseId) throw new Error('start copied no exercise')
    return { workoutId: result.workoutId, workoutExerciseId }
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aRepo = createSupabaseWorkoutRepository(a.client)
    bRepo = createSupabaseWorkoutRepository(b.client)
  })

  // A user has at most one workout in progress, so each test removes the workouts it made.
  afterEach(async () => {
    if (aWorkoutIds.length > 0) await a.client.from('workouts').delete().in('id', aWorkoutIds.splice(0))
    if (bWorkoutIds.length > 0) await b.client.from('workouts').delete().in('id', bWorkoutIds.splice(0))
  })

  afterAll(async () => {
    if (aSplitIds.length > 0) await a.client.from('splits').delete().in('id', aSplitIds)
    if (bSplitIds.length > 0) await b.client.from('splits').delete().in('id', bSplitIds)
    if (aExerciseIds.length > 0) await a.client.from('exercises').delete().in('id', aExerciseIds)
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

  it("summarises the user's finished workouts for History, newest first; B never sees A's", async () => {
    const bench = await createCustomExercise('Contract test: bench')
    const { splitDayId } = await createSplitDay(a, [])
    const older = await insertWorkout(a, {
      startedAt: '2026-03-01T17:00:00+00:00',
      endedAt: '2026-03-01T18:00:00+00:00',
      activeSeconds: 1500,
      restSeconds: 2100,
    })
    const newer = await insertWorkout(a, {
      splitDayId,
      startedAt: '2026-03-02T17:00:00+00:00',
      endedAt: '2026-03-02T18:10:00+00:00',
      activeSeconds: 1800,
      restSeconds: 2400,
    })
    await insertWorkout(a, { startedAt: '2026-03-03T17:00:00+00:00', endedAt: null })
    await insertWorkout(b, { startedAt: '2026-03-04T17:00:00+00:00', endedAt: '2026-03-04T18:00:00+00:00' })
    // The newer workout: two exercises, with one warm-up and three working sets between them.
    const [first, second] = [crypto.randomUUID(), crypto.randomUUID()]
    const items = await a.client.from('workout_exercises').insert([
      { id: first, workout_id: newer, exercise_id: bench, position: 0 },
      { id: second, workout_id: newer, exercise_id: bench, position: 1 },
    ])
    if (items.error) throw new Error(items.error.message)
    const sets = await a.client.from('sets').insert([
      { workout_exercise_id: first, set_number: 1, weight_lb: 95, reps: 8, is_warmup: true, completed_at: '2026-03-02T17:05:00+00:00' },
      { workout_exercise_id: first, set_number: 2, weight_lb: 185, reps: 5, is_warmup: false, completed_at: '2026-03-02T17:10:00+00:00' },
      { workout_exercise_id: first, set_number: 3, weight_lb: 185, reps: 5, is_warmup: false, completed_at: '2026-03-02T17:15:00+00:00' },
      { workout_exercise_id: second, set_number: 1, weight_lb: 135, reps: 10, is_warmup: false, completed_at: '2026-03-02T17:40:00+00:00' },
    ])
    if (sets.error) throw new Error(sets.error.message)

    const aSummaries = await aRepo.listFinishedSummaries()
    const bSummaries = await bRepo.listFinishedSummaries()

    expect(aSummaries).toEqual([
      {
        id: newer,
        startedAt: '2026-03-02T17:00:00+00:00',
        endedAt: '2026-03-02T18:10:00+00:00',
        splitDayName: 'Push',
        activeSeconds: 1800,
        restSeconds: 2400,
        workingSetCount: 3,
        warmupSetCount: 1,
      },
      {
        id: older,
        startedAt: '2026-03-01T17:00:00+00:00',
        endedAt: '2026-03-01T18:00:00+00:00',
        splitDayName: null,
        activeSeconds: 1500,
        restSeconds: 2100,
        workingSetCount: 0,
        warmupSetCount: 0,
      },
    ])
    expect(bSummaries.map((summary) => summary.endedAt)).toEqual(['2026-03-04T18:00:00+00:00'])
  })

  it("starts from a split day: Active from started-at, zero totals, the day's exercises copied in order with targets", async () => {
    const bench = await createCustomExercise('Contract test: bench')
    const fly = await createCustomExercise('Contract test: fly (archived)', true)
    const { splitDayId } = await createSplitDay(a, [
      { exerciseId: fly, position: 1, targetSets: 4, targetReps: 12 },
      { exerciseId: bench, position: 0, targetSets: 3, targetReps: 5 },
    ])
    const startedAt = '2026-05-01T17:00:00+00:00'

    const result = await start(aRepo, splitDayId, startedAt)
    if (!result.ok) throw new Error(`start failed: ${result.error}`)
    const workout = await aRepo.get(result.workoutId)

    expect(workout).toMatchObject({
      id: result.workoutId,
      splitDayId,
      splitDayName: 'Push',
      startedAt,
      endedAt: null,
      // The timer waits for Start.
      timer: { phase: 'idle', phaseStartedAt: startedAt, activeSeconds: 0, restSeconds: 0 },
      notes: null,
    })
    expect(workout?.exercises).toEqual([
      expect.objectContaining({
        exerciseId: bench,
        exerciseName: 'Contract test: bench',
        exerciseArchived: false,
        isCompound: true,
        equipment: 'barbell',
        position: 0,
        targetSets: 3,
        targetReps: 5,
        sets: [],
      }),
      expect.objectContaining({ exerciseId: fly, exerciseArchived: true, position: 1, targetSets: 4, targetReps: 12 }),
    ])
    expect(await aRepo.getInProgress()).toEqual(workout)
  })

  it('later split edits do not change a started workout', async () => {
    const bench = await createCustomExercise('Contract test: bench')
    const row = await createCustomExercise('Contract test: row')
    const { splitDayId, itemIds } = await createSplitDay(a, [
      { exerciseId: bench, position: 0, targetSets: 3, targetReps: 5 },
      { exerciseId: row, position: 1, targetSets: 3, targetReps: 8 },
    ])
    const result = await start(aRepo, splitDayId, '2026-05-01T17:00:00+00:00')
    if (!result.ok) throw new Error(`start failed: ${result.error}`)
    const before = await aRepo.get(result.workoutId)

    await a.client.from('split_day_exercises').update({ target_sets: 5, target_reps: 3 }).eq('id', itemIds[0] ?? '')
    await a.client.from('split_day_exercises').delete().eq('id', itemIds[1] ?? '')
    await a.client
      .from('split_day_exercises')
      .insert({ split_day_id: splitDayId, exercise_id: row, position: 2, target_sets: 1, target_reps: 1 })

    expect(await aRepo.get(result.workoutId)).toEqual(before)
  })

  it('starts an empty workout; a second start is a conflict', async () => {
    const first = await start(aRepo, null, '2026-05-01T17:00:00+00:00')
    const second = await start(aRepo, null, '2026-05-01T17:01:00+00:00')

    if (!first.ok) throw new Error(`start failed: ${first.error}`)
    expect(second).toEqual({ ok: false, error: 'conflict' })
    expect(await aRepo.getInProgress()).toMatchObject({
      id: first.workoutId,
      splitDayId: null,
      splitDayName: null,
      exercises: [],
    })
  })

  it("refuses to start from another user's split day", async () => {
    const { splitDayId } = await createSplitDay(b, [])

    const result = await start(aRepo, splitDayId, '2026-05-01T17:00:00+00:00')

    expect(result).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.getInProgress()).toBeNull()
  })

  it('get lists sets by set number; delete_set renumbers the rest 1..n and is idempotent', async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const setIds = await insertSets(workoutExerciseId, 4)

    const tree = await aRepo.get(workoutId)
    expect(tree?.exercises[0]?.sets).toEqual(
      setIds.map((id, i) => ({
        id,
        setNumber: i + 1,
        weightLb: 100 + i * 10,
        reps: 5,
        rpe: null,
        isWarmup: false,
        completedAt: `2026-05-01T17:0${i}:00+00:00`,
      })),
    )

    const first = await a.client.rpc('delete_set', { set_id: setIds[1] ?? '' })
    const retry = await a.client.rpc('delete_set', { set_id: setIds[1] ?? '' })
    // B's call on A's set is a no-op: RLS hides the set.
    const byB = await b.client.rpc('delete_set', { set_id: setIds[0] ?? '' })

    expect(first.error).toBeNull()
    expect(retry.error).toBeNull()
    expect(byB.error).toBeNull()
    const after = await aRepo.get(workoutId)
    expect(after?.exercises[0]?.sets.map((set) => [set.id, set.setNumber])).toEqual([
      [setIds[0], 1],
      [setIds[2], 2],
      [setIds[3], 3],
    ])
  })

  it('logSet stores a set under its client id; logging the same id again succeeds without a duplicate', async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const set = {
      id: crypto.randomUUID(),
      workoutExerciseId,
      setNumber: 1,
      weightLb: 137.5,
      reps: 8,
      rpe: 8.5,
      isWarmup: true,
      completedAt: '2026-05-01T17:05:00+00:00',
    }

    expect(await aRepo.logSet(set)).toEqual({ ok: true })
    expect(await aRepo.logSet(set)).toEqual({ ok: true })

    const tree = await aRepo.get(workoutId)
    expect(tree?.exercises[0]?.sets).toEqual([
      { id: set.id, setNumber: 1, weightLb: 137.5, reps: 8, rpe: 8.5, isWarmup: true, completedAt: set.completedAt },
    ])
  })

  it("logSet refuses invalid input and B's logging into A's workout", async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const base = {
      workoutExerciseId,
      setNumber: 1,
      weightLb: 100,
      reps: 5,
      rpe: null,
      isWarmup: false,
      completedAt: '2026-05-01T17:05:00+00:00',
    }

    expect(await aRepo.logSet({ ...base, id: crypto.randomUUID(), reps: 0 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await bRepo.logSet({ ...base, id: crypto.randomUUID() })).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.get(workoutId))?.exercises[0]?.sets).toEqual([])
  })

  it('logSet at a set number another set already has moves that set down; a number past the end leaves no gap', async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const [first] = await insertSets(workoutExerciseId, 1)
    const clash = {
      id: crypto.randomUUID(),
      workoutExerciseId,
      setNumber: 1,
      weightLb: 100,
      reps: 5,
      rpe: null,
      isWarmup: false,
      completedAt: '2026-05-01T17:05:00+00:00',
    }

    const pastEnd = { ...clash, id: crypto.randomUUID(), setNumber: 9 }

    expect(await aRepo.logSet(clash)).toEqual({ ok: true })
    expect(await aRepo.logSet(pastEnd)).toEqual({ ok: true })
    expect((await aRepo.get(workoutId))?.exercises[0]?.sets.map((set) => [set.id, set.setNumber])).toEqual([
      [clash.id, 1],
      [first, 2],
      [pastEnd.id, 3],
    ])
  })

  it("updateSet changes weight, reps, RPE and warm-up but keeps completed_at; refuses invalid input and B's edit", async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const [first, second] = await insertSets(workoutExerciseId, 2)

    expect(await aRepo.updateSet(second ?? '', { weightLb: 112.5, reps: 3, rpe: 9.5, isWarmup: true })).toEqual({
      ok: true,
    })
    expect(await aRepo.updateSet(first ?? '', { weightLb: -5, reps: 5, rpe: null, isWarmup: false })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await bRepo.updateSet(first ?? '', { weightLb: 1, reps: 1, rpe: null, isWarmup: false })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await aRepo.updateSet(crypto.randomUUID(), { weightLb: 1, reps: 1, rpe: null, isWarmup: false })).toEqual({
      ok: false,
      error: 'not-found',
    })

    expect((await aRepo.get(workoutId))?.exercises[0]?.sets).toEqual([
      {
        id: first,
        setNumber: 1,
        weightLb: 100,
        reps: 5,
        rpe: null,
        isWarmup: false,
        completedAt: '2026-05-01T17:00:00+00:00',
      },
      {
        id: second,
        setNumber: 2,
        weightLb: 112.5,
        reps: 3,
        rpe: 9.5,
        isWarmup: true,
        completedAt: '2026-05-01T17:01:00+00:00',
      },
    ])
  })

  it("deleteSet renumbers the rest 1..n, succeeds again on retry, and can't touch B's sets", async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const setIds = await insertSets(workoutExerciseId, 3)

    expect(await aRepo.deleteSet(setIds[0] ?? '')).toEqual({ ok: true })
    expect(await aRepo.deleteSet(setIds[0] ?? '')).toEqual({ ok: true })
    expect(await bRepo.deleteSet(setIds[1] ?? '')).toEqual({ ok: true })

    expect((await aRepo.get(workoutId))?.exercises[0]?.sets.map((set) => [set.id, set.setNumber])).toEqual([
      [setIds[1], 1],
      [setIds[2], 2],
    ])
  })

  it("B can't read or discard A's workout; discard removes A's workout with its exercises and sets", async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    await insertSets(workoutExerciseId, 2)

    expect(await bRepo.get(workoutId)).toBeNull()
    expect(await bRepo.getInProgress()).toBeNull()
    expect(await bRepo.discard(workoutId)).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.get(workoutId)).not.toBeNull()

    expect(await aRepo.discard(workoutId)).toEqual({ ok: true })

    expect(await aRepo.get(workoutId)).toBeNull()
    expect(await aRepo.getInProgress()).toBeNull()
    const exercises = await a.client.from('workout_exercises').select('id').eq('workout_id', workoutId)
    expect(exercises.data).toEqual([])
    const sets = await a.client.from('sets').select('id').eq('workout_exercise_id', workoutExerciseId)
    expect(sets.data).toEqual([])
  })

  it('addExercise appends under its client id with no targets; a retry adds no duplicate; B and unknown exercises are refused', async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const row = await createCustomExercise('Contract test: row')
    const id = crypto.randomUUID()

    expect(await aRepo.addExercise(workoutId, row, id)).toEqual({ ok: true })
    expect(await aRepo.addExercise(workoutId, row, id)).toEqual({ ok: true })
    expect(await bRepo.addExercise(workoutId, row, crypto.randomUUID())).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.addExercise(workoutId, crypto.randomUUID(), crypto.randomUUID())).toEqual({
      ok: false,
      error: 'not-found',
    })

    const tree = await aRepo.get(workoutId)
    expect(tree?.exercises.map((item) => [item.id, item.position])).toEqual([
      [workoutExerciseId, 0],
      [id, 1],
    ])
    expect(tree?.exercises[1]).toMatchObject({
      exerciseId: row,
      exerciseName: 'Contract test: row',
      targetSets: null,
      targetReps: null,
      sets: [],
    })
  })

  it("removeExercise removes it with its sets and is idempotent; B's removal changes nothing", async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const row = await createCustomExercise('Contract test: row')
    const rowItem = crypto.randomUUID()
    await aRepo.addExercise(workoutId, row, rowItem)
    await insertSets(workoutExerciseId, 2)

    expect(await bRepo.removeExercise(workoutExerciseId)).toEqual({ ok: true })
    expect((await aRepo.get(workoutId))?.exercises.map((item) => item.id)).toEqual([workoutExerciseId, rowItem])

    expect(await aRepo.removeExercise(workoutExerciseId)).toEqual({ ok: true })
    expect(await aRepo.removeExercise(workoutExerciseId)).toEqual({ ok: true })

    expect((await aRepo.get(workoutId))?.exercises.map((item) => item.id)).toEqual([rowItem])
    const sets = await a.client.from('sets').select('id').eq('workout_exercise_id', workoutExerciseId)
    expect(sets.data).toEqual([])
  })

  it('reorderExercises rewrites positions 0..n−1; anything but the exact current ids is invalid; B is refused', async () => {
    const { workoutId, workoutExerciseId: bench } = await startWithOneExercise()
    const rowExercise = await createCustomExercise('Contract test: row')
    const row = crypto.randomUUID()
    const curl = crypto.randomUUID()
    await aRepo.addExercise(workoutId, rowExercise, row)
    await aRepo.addExercise(workoutId, rowExercise, curl)

    expect(await aRepo.reorderExercises(workoutId, [curl, bench])).toEqual({ ok: false, error: 'invalid-input' })
    expect(await aRepo.reorderExercises(workoutId, [curl, bench, bench])).toEqual({ ok: false, error: 'invalid-input' })
    expect(await aRepo.reorderExercises(workoutId, [curl, bench, row, crypto.randomUUID()])).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await bRepo.reorderExercises(workoutId, [curl, row, bench])).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.get(workoutId))?.exercises.map((item) => item.id)).toEqual([bench, row, curl])

    expect(await aRepo.reorderExercises(workoutId, [curl, bench, row])).toEqual({ ok: true })

    const tree = await aRepo.get(workoutId)
    expect(tree?.exercises.map((item) => [item.id, item.position, item.targetSets])).toEqual([
      [curl, 0, null],
      [bench, 1, 3],
      [row, 2, null],
    ])
  })

  it("exerciseHistory returns each exercise's sets with their workout context, archived included; B sees none of A's", async () => {
    const bench = await createCustomExercise('Contract test: bench')
    const fly = await createCustomExercise('Contract test: fly (archived)', true)
    const untouched = await createCustomExercise('Contract test: untouched')
    const startedAt = '2026-03-01T17:00:00+00:00'
    const endedAt = '2026-03-01T18:00:00+00:00'
    const workoutId = await insertWorkout(a, { startedAt, endedAt })
    const items = await a.client
      .from('workout_exercises')
      .insert([
        { workout_id: workoutId, exercise_id: fly, position: 0 },
        { workout_id: workoutId, exercise_id: bench, position: 1 },
      ])
      .select('id, exercise_id')
    if (items.error) throw new Error(items.error.message)
    const benchItem = items.data.find((row) => row.exercise_id === bench)?.id ?? ''
    const flyItem = items.data.find((row) => row.exercise_id === fly)?.id ?? ''
    const [benchSet] = await insertSets(benchItem, 1)
    const [flySet] = await insertSets(flyItem, 1)

    const history = await aRepo.exerciseHistory([bench, fly, untouched])

    const context = { workoutId, workoutStartedAt: startedAt, workoutEndedAt: endedAt }
    const set = { setNumber: 1, weightLb: 100, reps: 5, rpe: null, isWarmup: false, completedAt: '2026-05-01T17:00:00+00:00' }
    expect(history).toEqual({
      [bench]: [{ id: benchSet, ...context, workoutExerciseId: benchItem, workoutExercisePosition: 1, workoutExerciseNotes: null, ...set }],
      [fly]: [{ id: flySet, ...context, workoutExerciseId: flyItem, workoutExercisePosition: 0, workoutExerciseNotes: null, ...set }],
      [untouched]: [],
    })
    expect(await bRepo.exerciseHistory([bench, fly])).toEqual({ [bench]: [], [fly]: [] })
    expect(await aRepo.exerciseHistory([])).toEqual({})
  })

  it("saveTimer stores phase, phase start and totals; B can't save A's timer; a finished workout's timer is refused", async () => {
    const started = await start(aRepo, null, '2026-05-01T17:00:00+00:00')
    if (!started.ok) throw new Error(`start failed: ${started.error}`)
    const timer = {
      phase: 'rest' as const,
      phaseStartedAt: '2026-05-01T17:12:34+00:00',
      activeSeconds: 754,
      restSeconds: 0,
    }

    expect(await aRepo.saveTimer(started.workoutId, timer)).toEqual({ ok: true })
    expect(await bRepo.saveTimer(started.workoutId, { ...timer, restSeconds: 99 })).toEqual({
      ok: false,
      error: 'not-found',
    })
    expect(await aRepo.saveTimer(started.workoutId, { ...timer, activeSeconds: -1 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect((await aRepo.get(started.workoutId))?.timer).toEqual(timer)

    const finished = await insertWorkout(a, {
      startedAt: '2026-03-01T17:00:00+00:00',
      endedAt: '2026-03-01T18:00:00+00:00',
    })
    expect(await aRepo.saveTimer(finished, timer)).toEqual({ ok: false, error: 'not-found' })
  })

  it('discard refuses a finished workout', async () => {
    const id = await insertWorkout(a, { startedAt: '2026-03-01T17:00:00+00:00', endedAt: '2026-03-01T18:00:00+00:00' })

    expect(await aRepo.discard(id)).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.get(id)).not.toBeNull()
  })

  it('logSet puts a warm-up before the working sets, moving them down; a retry moves nothing again', async () => {
    const { workoutId, workoutExerciseId } = await startWithOneExercise()
    const at = '2026-05-01T17:05:00+00:00'
    const base = { workoutExerciseId, weightLb: 135, reps: 5, rpe: null, completedAt: at }
    const working = { ...base, id: crypto.randomUUID(), setNumber: 1, isWarmup: false }
    const warmup = { ...base, id: crypto.randomUUID(), setNumber: 1, isWarmup: true, weightLb: 95 }

    expect(await aRepo.logSet(working)).toEqual({ ok: true })
    expect(await aRepo.logSet(warmup)).toEqual({ ok: true })
    expect(await aRepo.logSet(warmup)).toEqual({ ok: true })

    const sets = (await aRepo.get(workoutId))?.exercises[0]?.sets ?? []
    expect(sets.map((set) => [set.id, set.setNumber])).toEqual([
      [warmup.id, 1],
      [working.id, 2],
    ])
  })

  it("deleteFinished deletes a finished workout with its exercises and sets; refuses in-progress and B's", async () => {
    const { workoutId: inProgress } = await startWithOneExercise()
    expect(await aRepo.deleteFinished(inProgress)).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.get(inProgress)).not.toBeNull()
    expect(await aRepo.discard(inProgress)).toEqual({ ok: true })

    const finished = await insertWorkout(a, { startedAt: '2026-03-01T17:00:00+00:00', endedAt: '2026-03-01T18:00:00+00:00' })
    expect(await bRepo.deleteFinished(finished)).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.get(finished)).not.toBeNull()

    expect(await aRepo.deleteFinished(finished)).toEqual({ ok: true })
    expect(await aRepo.get(finished)).toBeNull()
    expect((await aRepo.listFinishedSummaries()).map((summary) => summary.id)).not.toContain(finished)
  })

  it("finish sets ended-at and final totals and lists the workout as finished; a retry succeeds; B can't finish A's", async () => {
    const { workoutId } = await startWithOneExercise()
    const endedAt = '2026-05-01T18:05:00+00:00'
    const totals = { activeSeconds: 2400, restSeconds: 1500 }

    expect(await bRepo.finish(workoutId, endedAt, totals)).toEqual({ ok: false, error: 'not-found' })
    expect(await aRepo.finish(workoutId, endedAt, { activeSeconds: -1, restSeconds: 0 })).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await aRepo.finish(workoutId, '2026-05-01T16:00:00+00:00', totals)).toEqual({
      ok: false,
      error: 'invalid-input',
    })
    expect(await aRepo.finish(workoutId, endedAt, totals)).toEqual({ ok: true })
    // A retry of a finish that already reached the server.
    expect(await aRepo.finish(workoutId, endedAt, totals)).toEqual({ ok: true })

    const workout = await aRepo.get(workoutId)
    expect(Date.parse(workout?.endedAt ?? '')).toBe(Date.parse(endedAt))
    expect(workout?.timer).toMatchObject(totals)
    expect(await aRepo.getInProgress()).toBeNull()
    const refs = await aRepo.listFinished()
    expect(refs.some((ref) => ref.splitDayId === workout?.splitDayId && Date.parse(ref.endedAt) === Date.parse(endedAt))).toBe(
      true,
    )
    // Finishing again with another end time is refused: the workout is already finished.
    expect(await aRepo.finish(workoutId, '2026-05-01T19:00:00+00:00', totals)).toEqual({ ok: false, error: 'not-found' })
  })

  it("saveNotes stores and clears notes on in-progress and finished workouts; B can't save A's", async () => {
    const started = await start(aRepo, null, '2026-05-01T17:00:00+00:00')
    if (!started.ok) throw new Error(`start failed: ${started.error}`)
    const finished = await insertWorkout(a, { startedAt: '2026-03-01T17:00:00+00:00', endedAt: '2026-03-01T18:00:00+00:00' })

    expect(await aRepo.saveNotes(started.workoutId, 'Left shoulder felt tight')).toEqual({ ok: true })
    expect(await aRepo.saveNotes(finished, 'Easy day')).toEqual({ ok: true })
    expect(await bRepo.saveNotes(started.workoutId, 'hacked')).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.get(started.workoutId))?.notes).toBe('Left shoulder felt tight')
    expect((await aRepo.get(finished))?.notes).toBe('Easy day')

    expect(await aRepo.saveNotes(finished, null)).toEqual({ ok: true })
    expect((await aRepo.get(finished))?.notes).toBeNull()
  })

  it("saveExerciseNotes stores and clears a workout exercise's note, shown in get and exerciseHistory; B can't save A's", async () => {
    const bench = await createCustomExercise('Contract test: bench')
    const started = await start(aRepo, null, '2026-05-01T17:00:00+00:00')
    if (!started.ok) throw new Error(`start failed: ${started.error}`)
    const id = crypto.randomUUID()
    expect(await aRepo.addExercise(started.workoutId, bench, id)).toEqual({ ok: true })
    expect((await aRepo.get(started.workoutId))?.exercises[0]?.notes).toBeNull()

    expect(await aRepo.saveExerciseNotes(id, 'Wide grip')).toEqual({ ok: true })
    expect(await bRepo.saveExerciseNotes(id, 'hacked')).toEqual({ ok: false, error: 'not-found' })
    expect((await aRepo.get(started.workoutId))?.exercises[0]?.notes).toBe('Wide grip')
    const logged = await aRepo.logSet({
      id: crypto.randomUUID(),
      workoutExerciseId: id,
      setNumber: 1,
      weightLb: 135,
      reps: 5,
      rpe: null,
      isWarmup: false,
      completedAt: '2026-05-01T17:05:00+00:00',
    })
    expect(logged).toEqual({ ok: true })
    expect((await aRepo.exerciseHistory([bench]))[bench]?.[0]?.workoutExerciseNotes).toBe('Wide grip')

    expect(await aRepo.saveExerciseNotes(id, null)).toEqual({ ok: true })
    expect((await aRepo.get(started.workoutId))?.exercises[0]?.notes).toBeNull()
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { GymSupabaseClient } from './client.ts'
import { newTestClient, signInAs, type SignedInTestUser } from './contractTestClients.ts'
import type { TablesInsert } from './database.types.ts'

type WorkoutTree = { workoutId: string; workoutExerciseId: string; setId: string }

const loggedAt = '2026-01-02T03:04:05+00:00'

async function createCustomExercise(user: SignedInTestUser, name: string): Promise<string> {
  const { data, error } = await user.client
    .from('exercises')
    .insert({ owner_id: user.session.userId, name })
    .select('id')
    .single()
  if (error) throw new Error(`Could not create custom exercise: ${error.message}`)
  return data.id
}

/** Creates a finished workout with one exercise and one logged set, owned by the signed-in user. */
async function createWorkoutTree(user: SignedInTestUser, exerciseId: string): Promise<WorkoutTree> {
  const workout = await user.client
    .from('workouts')
    .insert({ user_id: user.session.userId, started_at: loggedAt, ended_at: loggedAt, notes: 'Contract test' })
    .select('id')
    .single()
  if (workout.error) throw new Error(`Could not create workout: ${workout.error.message}`)
  const workoutExercise = await user.client
    .from('workout_exercises')
    .insert({ workout_id: workout.data.id, exercise_id: exerciseId, position: 0 })
    .select('id')
    .single()
  if (workoutExercise.error) throw new Error(`Could not create workout exercise: ${workoutExercise.error.message}`)
  const set = await user.client
    .from('sets')
    .insert({ workout_exercise_id: workoutExercise.data.id, set_number: 1, weight_lb: 135, reps: 5, completed_at: loggedAt })
    .select('id')
    .single()
  if (set.error) throw new Error(`Could not create set: ${set.error.message}`)
  return { workoutId: workout.data.id, workoutExerciseId: workoutExercise.data.id, setId: set.data.id }
}

/** Removes everything a test user created here: workouts and splits (cascading to their children), then exercises. */
async function cleanUp(
  client: GymSupabaseClient,
  ids: { workouts: string[]; splits: string[]; exercises: string[] },
): Promise<void> {
  if (ids.workouts.length > 0) await client.from('workouts').delete().in('id', ids.workouts)
  if (ids.splits.length > 0) await client.from('splits').delete().in('id', ids.splits)
  if (ids.exercises.length > 0) await client.from('exercises').delete().in('id', ids.exercises)
}

describe('workouts, workout exercises and sets', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aExerciseId: string
  let aTree: WorkoutTree
  const aIds = { workouts: [] as string[], splits: [] as string[], exercises: [] as string[] }
  const bIds = { workouts: [] as string[], splits: [] as string[], exercises: [] as string[] }

  /** Inserts one set on A's workout exercise and returns the error (null if accepted). */
  async function insertSet(overrides: Partial<TablesInsert<'sets'>>) {
    const { data, error } = await a.client
      .from('sets')
      .insert({
        workout_exercise_id: aTree.workoutExerciseId,
        set_number: 2,
        weight_lb: 100,
        reps: 5,
        completed_at: loggedAt,
        ...overrides,
      })
      .select('id')
    if (data) await a.client.from('sets').delete().in('id', data.map((row) => row.id))
    return error
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aExerciseId = await createCustomExercise(a, 'Contract test: A squat')
    aIds.exercises.push(aExerciseId)
    aTree = await createWorkoutTree(a, aExerciseId)
    aIds.workouts.push(aTree.workoutId)
  })

  afterAll(async () => {
    await cleanUp(b.client, bIds)
    await cleanUp(a.client, aIds)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it("B cannot read A's workout, workout exercise or set", async () => {
    const workout = await b.client.from('workouts').select('id').eq('id', aTree.workoutId)
    const workoutExercise = await b.client.from('workout_exercises').select('id').eq('id', aTree.workoutExerciseId)
    const set = await b.client.from('sets').select('id').eq('id', aTree.setId)

    expect([workout.error, workoutExercise.error, set.error]).toEqual([null, null, null])
    expect([workout.data, workoutExercise.data, set.data]).toEqual([[], [], []])
  })

  it("B cannot update or delete A's workout, workout exercise or set", async () => {
    const results = await Promise.all([
      b.client.from('workouts').update({ notes: 'Hijacked' }).eq('id', aTree.workoutId).select('id'),
      b.client.from('workout_exercises').update({ position: 9 }).eq('id', aTree.workoutExerciseId).select('id'),
      b.client.from('sets').update({ reps: 99 }).eq('id', aTree.setId).select('id'),
      b.client.from('sets').delete().eq('id', aTree.setId).select('id'),
      b.client.from('workout_exercises').delete().eq('id', aTree.workoutExerciseId).select('id'),
      b.client.from('workouts').delete().eq('id', aTree.workoutId).select('id'),
    ])

    expect(results.map((r) => r.data ?? [])).toEqual([[], [], [], [], [], []])
    const workout = await a.client.from('workouts').select('notes').eq('id', aTree.workoutId)
    const workoutExercise = await a.client.from('workout_exercises').select('position').eq('id', aTree.workoutExerciseId)
    const set = await a.client.from('sets').select('reps').eq('id', aTree.setId)
    expect(workout.data).toEqual([{ notes: 'Contract test' }])
    expect(workoutExercise.data).toEqual([{ position: 0 }])
    expect(set.data).toEqual([{ reps: 5 }])
  })

  it("B cannot create a workout for A, add an exercise to A's workout or a set to A's workout exercise", async () => {
    const bExerciseId = await createCustomExercise(b, 'Contract test: B row')
    bIds.exercises.push(bExerciseId)

    const workout = await b.client.from('workouts').insert({ user_id: a.session.userId })
    const workoutExercise = await b.client
      .from('workout_exercises')
      .insert({ workout_id: aTree.workoutId, exercise_id: bExerciseId, position: 1 })
    const set = await b.client
      .from('sets')
      .insert({ workout_exercise_id: aTree.workoutExerciseId, set_number: 2, weight_lb: 1, reps: 1, completed_at: loggedAt })

    expect([workout.error, workoutExercise.error, set.error].map((e) => e !== null)).toEqual([true, true, true])
    const aSets = await a.client.from('sets').select('id').eq('workout_exercise_id', aTree.workoutExerciseId)
    expect(aSets.data).toEqual([{ id: aTree.setId }])
  })

  it("B cannot reference A's custom exercise from B's workout", async () => {
    const bExerciseId = await createCustomExercise(b, 'Contract test: B press')
    bIds.exercises.push(bExerciseId)
    const bTree = await createWorkoutTree(b, bExerciseId)
    bIds.workouts.push(bTree.workoutId)

    const insert = await b.client
      .from('workout_exercises')
      .insert({ workout_id: bTree.workoutId, exercise_id: aExerciseId, position: 1 })
    const update = await b.client
      .from('workout_exercises')
      .update({ exercise_id: aExerciseId })
      .eq('id', bTree.workoutExerciseId)

    expect(insert.error).not.toBeNull()
    expect(update.error).not.toBeNull()
    const bRows = await b.client.from('workout_exercises').select('exercise_id').eq('workout_id', bTree.workoutId)
    expect(bRows.data).toEqual([{ exercise_id: bExerciseId }])
  })

  it("B cannot point B's workout at A's split day", async () => {
    const split = await a.client
      .from('splits')
      .insert({ user_id: a.session.userId, name: 'Contract test: A split', is_active: false })
      .select('id')
      .single()
    if (split.error) throw new Error(split.error.message)
    aIds.splits.push(split.data.id)
    const day = await a.client
      .from('split_days')
      .insert({ split_id: split.data.id, name: 'Legs', position: 0 })
      .select('id')
      .single()
    if (day.error) throw new Error(day.error.message)

    const { data, error } = await b.client
      .from('workouts')
      .insert({ user_id: b.session.userId, split_day_id: day.data.id, started_at: loggedAt, ended_at: loggedAt })
      .select('id')
    bIds.workouts.push(...(data ?? []).map((row) => row.id))

    expect(error).not.toBeNull()
  })

  it('a new workout starts in progress, in the Active phase, with zero totals', async () => {
    const existing = await a.client.from('workouts').select('id').is('ended_at', null)
    expect(existing.data).toEqual([])

    const { data, error } = await a.client
      .from('workouts')
      .insert({ user_id: a.session.userId })
      .select('id, started_at, ended_at, timer_phase, phase_started_at, active_seconds, rest_seconds')
      .single()
    if (data) aIds.workouts.push(data.id)

    expect(error).toBeNull()
    expect(data).toMatchObject({ ended_at: null, timer_phase: 'active', active_seconds: 0, rest_seconds: 0 })
    expect(data?.phase_started_at).toEqual(expect.any(String))
    // End it at its database start time: this machine's clock may run behind the database's now().
    await a.client.from('workouts').update({ ended_at: data?.started_at }).eq('id', data?.id ?? '')
  })

  it('a second in-progress workout is rejected, but a finished one plus a new one is fine', async () => {
    const existing = await a.client.from('workouts').select('id').is('ended_at', null)
    expect(existing.data).toEqual([])

    // A already has a finished workout (aTree), so starting one is fine.
    const first = await a.client.from('workouts').insert({ user_id: a.session.userId }).select('id, started_at').single()
    if (first.data) aIds.workouts.push(first.data.id)
    const second = await a.client.from('workouts').insert({ user_id: a.session.userId }).select('id')
    aIds.workouts.push(...(second.data ?? []).map((row) => row.id))

    expect(first.error).toBeNull()
    expect(second.error).not.toBeNull()
    const inProgress = await a.client.from('workouts').select('id').is('ended_at', null)
    expect(inProgress.data).toEqual([{ id: first.data?.id }])
    await a.client.from('workouts').update({ ended_at: first.data?.started_at }).eq('id', first.data?.id ?? '')
  })

  it('the timer phase can switch to Rest but nothing else, and totals cannot go negative', async () => {
    const toRest = await a.client.from('workouts').update({ timer_phase: 'rest' }).eq('id', aTree.workoutId)
    const toPaused = await a.client.from('workouts').update({ timer_phase: 'paused' }).eq('id', aTree.workoutId)
    const negativeActive = await a.client.from('workouts').update({ active_seconds: -1 }).eq('id', aTree.workoutId)
    const negativeRest = await a.client.from('workouts').update({ rest_seconds: -1 }).eq('id', aTree.workoutId)

    expect(toRest.error).toBeNull()
    expect([toPaused.error, negativeActive.error, negativeRest.error].map((e) => e !== null)).toEqual([true, true, true])
    const after = await a.client.from('workouts').select('timer_phase, active_seconds, rest_seconds').eq('id', aTree.workoutId)
    expect(after.data).toEqual([{ timer_phase: 'rest', active_seconds: 0, rest_seconds: 0 }])
  })

  it('a valid set is accepted: zero added load, half-step RPE, warm-up flag', async () => {
    expect(await insertSet({ weight_lb: 0, rpe: 8.5, is_warmup: true })).toBeNull()
    expect(await insertSet({ rpe: 1 })).toBeNull()
    expect(await insertSet({ rpe: 10 })).toBeNull()
  })

  it.each([
    ['a negative weight', { weight_lb: -2.5 }],
    ['zero reps', { reps: 0 }],
    ['negative reps', { reps: -1 }],
    ['RPE below 1', { rpe: 0.5 }],
    ['RPE above 10', { rpe: 10.5 }],
    ['RPE not on a half step', { rpe: 7.25 }],
    ['RPE close to but not on a half step', { rpe: 7.95 }],
  ])('a set with %s is rejected', async (_label, overrides) => {
    expect(await insertSet(overrides)).not.toBeNull()
  })

  it('a second set with the same set number on the same workout exercise is rejected', async () => {
    // aTree already holds set 1.
    const error = await insertSet({ set_number: 1 })

    expect(error?.code).toBe('23505')
    const sets = await a.client.from('sets').select('set_number').eq('workout_exercise_id', aTree.workoutExerciseId)
    expect(sets.data).toEqual([{ set_number: 1 }])
  })

  it('a workout cannot end before it started', async () => {
    const inserted = await a.client
      .from('workouts')
      .insert({ user_id: a.session.userId, started_at: loggedAt, ended_at: '2026-01-02T03:04:04+00:00' })
      .select('id')
    aIds.workouts.push(...(inserted.data ?? []).map((row) => row.id))
    const updated = await a.client
      .from('workouts')
      .update({ ended_at: '2026-01-01T00:00:00+00:00' })
      .eq('id', aTree.workoutId)
      .select('id')

    expect([inserted.error?.code, updated.error?.code]).toEqual(['23514', '23514'])
    const after = await a.client.from('workouts').select('ended_at').eq('id', aTree.workoutId)
    expect(after.data).toEqual([{ ended_at: loggedAt }])
  })

  it('a set without a logged time is rejected', async () => {
    const { error } = await a.client
      .from('sets')
      .insert({ workout_exercise_id: aTree.workoutExerciseId, set_number: 2, weight_lb: 100, reps: 5 } as TablesInsert<'sets'>)

    expect(error).not.toBeNull()
  })

  it('a set reads back exactly as logged: 225 lb is 225 and is not a warm-up by default', async () => {
    const { data, error } = await a.client
      .from('sets')
      .insert({ workout_exercise_id: aTree.workoutExerciseId, set_number: 2, weight_lb: 225, reps: 3, completed_at: loggedAt })
      .select('id, weight_lb, reps, rpe, is_warmup, completed_at')
      .single()
    if (data) await a.client.from('sets').delete().eq('id', data.id)

    expect(error).toBeNull()
    expect(data).toMatchObject({ weight_lb: 225, reps: 3, rpe: null, is_warmup: false, completed_at: loggedAt })
  })

  it('deleting a workout removes its workout exercises and sets', async () => {
    const tree = await createWorkoutTree(a, aExerciseId)
    aIds.workouts.push(tree.workoutId)

    const { error } = await a.client.from('workouts').delete().eq('id', tree.workoutId)

    expect(error).toBeNull()
    const workoutExercises = await a.client.from('workout_exercises').select('id').eq('id', tree.workoutExerciseId)
    const sets = await a.client.from('sets').select('id').eq('id', tree.setId)
    expect([workoutExercises.data, sets.data]).toEqual([[], []])
  })

  it('deleting a split day leaves the workout with no split day', async () => {
    const split = await a.client
      .from('splits')
      .insert({ user_id: a.session.userId, name: 'Contract test: A plan', is_active: false })
      .select('id')
      .single()
    if (split.error) throw new Error(split.error.message)
    aIds.splits.push(split.data.id)
    const day = await a.client
      .from('split_days')
      .insert({ split_id: split.data.id, name: 'Pull', position: 0 })
      .select('id')
      .single()
    if (day.error) throw new Error(day.error.message)
    const workout = await a.client
      .from('workouts')
      .insert({ user_id: a.session.userId, split_day_id: day.data.id, started_at: loggedAt, ended_at: loggedAt })
      .select('id')
      .single()
    if (workout.error) throw new Error(workout.error.message)
    aIds.workouts.push(workout.data.id)

    const { error } = await a.client.from('split_days').delete().eq('id', day.data.id)

    expect(error).toBeNull()
    const after = await a.client.from('workouts').select('split_day_id').eq('id', workout.data.id)
    expect(after.data).toEqual([{ split_day_id: null }])
  })

  it('deleting an exercise that a workout uses is refused', async () => {
    const { error } = await a.client.from('exercises').delete().eq('id', aExerciseId)

    expect(error).not.toBeNull()
    const after = await a.client.from('exercises').select('id').eq('id', aExerciseId)
    expect(after.data).toEqual([{ id: aExerciseId }])
  })

  it('a signed-out client cannot read any workout, workout exercise or set', async () => {
    const client = newTestClient()

    const results = await Promise.all([
      client.from('workouts').select('id'),
      client.from('workout_exercises').select('id'),
      client.from('sets').select('id'),
    ])

    expect(results.map((r) => r.data ?? [])).toEqual([[], [], []])
  })
})

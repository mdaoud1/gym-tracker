import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import type { ImportPlan } from '../../domain/index.ts'
import type { ImportRepository } from '../importRepository.ts'
import type { WorkoutRepository } from '../workoutRepository.ts'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseImportRepository } from './supabaseImportRepository.ts'
import { createSupabaseWorkoutRepository } from './supabaseWorkoutRepository.ts'

describe('ImportRepository', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aImports: ImportRepository
  let aWorkouts: WorkoutRepository
  let builtInId: string
  let aCustomId: string
  let bCustomId: string
  const aImportIds: string[] = []

  async function createCustomExercise(user: SignedInTestUser, name: string): Promise<string> {
    const { data, error } = await user.client
      .from('exercises')
      .insert({ owner_id: user.session.userId, name, equipment: 'barbell', is_compound: false })
      .select('id')
      .single()
    if (error) throw new Error(`Could not create exercise: ${error.message}`)
    return data.id
  }

  async function importIds(): Promise<string[]> {
    const { data, error } = await a.client.from('imports').select('id')
    if (error) throw new Error(error.message)
    return data.map((row) => row.id)
  }

  function plan(workouts: ImportPlan['workouts']): ImportPlan {
    const sets = workouts.flatMap((workout) => workout.exercises.flatMap((item) => item.sets))
    return {
      workouts,
      summary: {
        workoutCount: workouts.length,
        setCount: sets.length,
        exerciseCount: new Set(workouts.flatMap((workout) => workout.exercises.map((item) => item.exerciseId))).size,
        firstDate: workouts[0]?.date ?? null,
        lastDate: workouts[workouts.length - 1]?.date ?? null,
      },
    }
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aImports = createSupabaseImportRepository(a.client)
    aWorkouts = createSupabaseWorkoutRepository(a.client)
    const builtIn = await a.client.from('exercises').select('id').is('owner_id', null).limit(1).single()
    if (builtIn.error) throw new Error(builtIn.error.message)
    builtInId = builtIn.data.id
    aCustomId = await createCustomExercise(a, 'Contract test: import curl')
    bCustomId = await createCustomExercise(b, "Contract test: B's import curl")
  })

  // Undo is deleting the imports row: its workouts, workout exercises and sets cascade.
  afterEach(async () => {
    if (aImportIds.length > 0) await a.client.from('imports').delete().in('id', aImportIds.splice(0))
  })

  afterAll(async () => {
    await a.client.from('exercises').delete().eq('id', aCustomId)
    await b.client.from('exercises').delete().eq('id', bCustomId)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it('creates one finished workout per planned date at noon local time, with exercises, sets and ordered completion times', async () => {
    const result = await aImports.importWorkouts(
      plan([
        {
          date: '2026-03-02',
          notes: 'Curl: ez bar',
          exercises: [
            {
              exerciseId: builtInId,
              sets: [
                { setNumber: 1, weightLb: 45, reps: 10, rpe: null, isWarmup: true },
                { setNumber: 2, weightLb: 135.5, reps: 5, rpe: 8.5, isWarmup: false },
              ],
            },
            { exerciseId: aCustomId, sets: [{ setNumber: 1, weightLb: 30, reps: 12, rpe: null, isWarmup: false }] },
          ],
        },
        {
          date: '2026-07-01',
          notes: null,
          exercises: [{ exerciseId: aCustomId, sets: [{ setNumber: 1, weightLb: 0, reps: 8, rpe: 10, isWarmup: false }] }],
        },
      ]),
      null,
      'America/New_York',
    )
    if (!result.ok) throw new Error(`import failed: ${result.error}`)
    aImportIds.push(result.importId)
    expect(result).toEqual({ ok: true, importId: expect.any(String), workoutCount: 2, setCount: 4 })

    const created = await a.client
      .from('workouts')
      .select('id')
      .eq('import_id', result.importId)
      .order('started_at', { ascending: true })
    if (created.error) throw new Error(created.error.message)
    const [winter, summer] = await Promise.all(created.data.map((row) => aWorkouts.get(row.id)))

    // Noon in New York: UTC−5 in March, UTC−4 (daylight time) in July.
    expect(winter).toMatchObject({
      splitDayId: null,
      startedAt: '2026-03-02T17:00:00+00:00',
      endedAt: '2026-03-02T17:00:00+00:00',
      notes: 'Curl: ez bar',
      timer: { phaseStartedAt: '2026-03-02T17:00:00+00:00', activeSeconds: 0, restSeconds: 0 },
    })
    expect(
      winter?.exercises.map((item) => ({
        exerciseId: item.exerciseId,
        position: item.position,
        sets: item.sets.map(({ setNumber, weightLb, reps, rpe, isWarmup, completedAt }) => ({
          setNumber,
          weightLb,
          reps,
          rpe,
          isWarmup,
          completedAt,
        })),
      })),
    ).toEqual([
      {
        exerciseId: builtInId,
        position: 0,
        sets: [
          { setNumber: 1, weightLb: 45, reps: 10, rpe: null, isWarmup: true, completedAt: '2026-03-02T17:00:01+00:00' },
          { setNumber: 2, weightLb: 135.5, reps: 5, rpe: 8.5, isWarmup: false, completedAt: '2026-03-02T17:00:02+00:00' },
        ],
      },
      {
        exerciseId: aCustomId,
        position: 1,
        sets: [{ setNumber: 1, weightLb: 30, reps: 12, rpe: null, isWarmup: false, completedAt: '2026-03-02T17:00:03+00:00' }],
      },
    ])
    expect(summer).toMatchObject({ startedAt: '2026-07-01T16:00:00+00:00', endedAt: '2026-07-01T16:00:00+00:00', notes: null })
    expect(summer?.exercises[0]?.sets).toMatchObject([{ weightLb: 0, reps: 8, rpe: 10, completedAt: '2026-07-01T16:00:01+00:00' }])
  })

  it('imported workouts show in finished summaries and exercise history like any other', async () => {
    const result = await aImports.importWorkouts(
      plan([
        {
          date: '2026-02-10',
          notes: null,
          exercises: [
            {
              exerciseId: aCustomId,
              sets: [
                { setNumber: 1, weightLb: 20, reps: 15, rpe: null, isWarmup: true },
                { setNumber: 2, weightLb: 35, reps: 10, rpe: null, isWarmup: false },
              ],
            },
          ],
        },
      ]),
      'old-log.csv',
      'UTC',
    )
    if (!result.ok) throw new Error(`import failed: ${result.error}`)
    aImportIds.push(result.importId)

    const summaries = await aWorkouts.listFinishedSummaries()
    expect(summaries).toContainEqual({
      id: expect.any(String),
      startedAt: '2026-02-10T12:00:00+00:00',
      endedAt: '2026-02-10T12:00:00+00:00',
      splitDayName: null,
      activeSeconds: 0,
      restSeconds: 0,
      workingSetCount: 1,
      warmupSetCount: 1,
    })
    const history = await aWorkouts.exerciseHistory([aCustomId])
    expect(history[aCustomId]?.map((set) => [set.workoutStartedAt, set.weightLb, set.isWarmup])).toEqual([
      ['2026-02-10T12:00:00+00:00', 20, true],
      ['2026-02-10T12:00:00+00:00', 35, false],
    ])
  })

  it("saves nothing when the plan uses another user's custom exercise", async () => {
    const before = await importIds()

    const result = await aImports.importWorkouts(
      plan([
        {
          date: '2026-02-11',
          notes: null,
          exercises: [
            { exerciseId: builtInId, sets: [{ setNumber: 1, weightLb: 100, reps: 5, rpe: null, isWarmup: false }] },
            { exerciseId: bCustomId, sets: [{ setNumber: 1, weightLb: 30, reps: 12, rpe: null, isWarmup: false }] },
          ],
        },
      ]),
      null,
      'UTC',
    )

    expect(result).toEqual({ ok: false, error: 'unknown-exercise' })
    expect(await importIds()).toEqual(before)
    const stray = await a.client.from('workouts').select('id').eq('started_at', '2026-02-11T12:00:00+00:00')
    expect(stray.data).toEqual([])
  })
})

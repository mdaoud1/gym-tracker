// How write failures are classified, driven through a fake Supabase client: the server's refusals
// (constraint and check violations) must come back as rejections the session rolls back, and only
// network-style failures as `unknown` (retried). The happy paths run against the real project in
// workoutRepository.contract.test.ts.
import { describe, expect, it } from 'vitest'
import type { GymSupabaseClient } from './client.ts'
import { createSupabaseWorkoutRepository } from './supabaseWorkoutRepository.ts'

type Response = { data: unknown; error: { code: string; message: string } | null }

/**
 * A client whose queries and RPCs answer with `responses` in order (any chain of builder calls, then
 * awaited). Always signed in.
 */
function repositoryAnswering(...responses: Response[]) {
  const next = () => responses.shift() ?? { data: null, error: null }
  const query = (): unknown =>
    new Proxy(
      {},
      {
        get(_, key) {
          if (key === 'then') {
            const response = next()
            return (resolve: (value: Response) => void) => resolve(response)
          }
          return () => query()
        },
      },
    )
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null }) },
    from: () => query(),
    rpc: () => query(),
  }
  return createSupabaseWorkoutRepository(client as unknown as GymSupabaseClient)
}

const failure = (code: string, message = 'refused') => ({ data: null, error: { code, message } })
const SET_NUMBER_TAKEN = failure(
  '23505',
  'duplicate key value violates unique constraint "sets_workout_exercise_id_set_number_key"',
)
const CHECK_FAILED = failure('23514', 'new row for relation "sets" violates check constraint "sets_reps_check"')
const PARENT_MISSING = failure('23503', 'insert or update on table "sets" violates foreign key constraint')
// postgrest-js reports a failed fetch with an empty code.
const NO_NETWORK = failure('', 'TypeError: Failed to fetch')

const set = {
  id: 'set-1',
  workoutExerciseId: 'we-1',
  setNumber: 2,
  weightLb: 100,
  reps: 5,
  rpe: null,
  isWarmup: false,
  completedAt: '2026-05-01T17:05:00.000Z',
}
const input = { weightLb: 100, reps: 5, rpe: null, isWarmup: false }

describe('Supabase workout repository: write failures', () => {
  it('logSet: a taken set number is a conflict, a check violation invalid input, a missing parent not found', async () => {
    expect(await repositoryAnswering(SET_NUMBER_TAKEN).logSet(set)).toEqual({ ok: false, error: 'conflict' })
    expect(await repositoryAnswering(CHECK_FAILED).logSet(set)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await repositoryAnswering(PARENT_MISSING).logSet(set)).toEqual({ ok: false, error: 'not-found' })
  })

  it('logSet: a duplicate of the set itself is still a retry that already saved', async () => {
    const duplicate = failure('23505', 'duplicate key value violates unique constraint "sets_pkey"')
    expect(await repositoryAnswering(duplicate).logSet(set)).toEqual({ ok: true })
  })

  it('updateSet and deleteSet: server refusals are rejections, not retried failures', async () => {
    expect(await repositoryAnswering(CHECK_FAILED).updateSet('set-1', input)).toEqual({ ok: false, error: 'invalid-input' })
    expect(await repositoryAnswering(SET_NUMBER_TAKEN).deleteSet('set-1')).toEqual({ ok: false, error: 'conflict' })
    expect(await repositoryAnswering(PARENT_MISSING).deleteSet('set-1')).toEqual({ ok: false, error: 'not-found' })
  })

  it('removeExercise and reorderExercises: server refusals are rejections, not retried failures', async () => {
    expect(await repositoryAnswering(PARENT_MISSING).removeExercise('we-1')).toEqual({ ok: false, error: 'not-found' })
    const workout = { data: { id: 'w1', workout_exercises: [{ id: 'we-1' }, { id: 'we-2' }] }, error: null }
    expect(await repositoryAnswering(workout, CHECK_FAILED).reorderExercises('w1', ['we-2', 'we-1'])).toEqual({
      ok: false,
      error: 'invalid-input',
    })
  })

  it('network failures stay unknown, so the session retries them', async () => {
    expect(await repositoryAnswering(NO_NETWORK).logSet(set)).toEqual({ ok: false, error: 'unknown' })
    expect(await repositoryAnswering(NO_NETWORK).updateSet('set-1', input)).toEqual({ ok: false, error: 'unknown' })
    expect(await repositoryAnswering(NO_NETWORK).deleteSet('set-1')).toEqual({ ok: false, error: 'unknown' })
    expect(await repositoryAnswering(NO_NETWORK).removeExercise('we-1')).toEqual({ ok: false, error: 'unknown' })
  })

  it('an expired sign-in (PostgREST JWT errors) stays retryable', async () => {
    expect(await repositoryAnswering(failure('PGRST301', 'JWT expired')).logSet(set)).toEqual({ ok: false, error: 'unknown' })
  })
})

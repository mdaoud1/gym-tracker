// How import failures are classified, driven through a fake Supabase client. The happy path runs
// against the real project in importRepository.contract.test.ts.
import { describe, expect, it } from 'vitest'
import type { ImportPlan } from '../../domain/index.ts'
import type { GymSupabaseClient } from './client.ts'
import { createSupabaseImportRepository } from './supabaseImportRepository.ts'

type Response = { data: unknown; error: { code: string; message: string } | null }

/** A client whose RPC and table queries answer with `response` (any chain of builder calls, then awaited). */
function repositoryAnswering(response: Response, signedIn = true) {
  const query = (): unknown =>
    new Proxy(
      {},
      {
        get(_, key) {
          if (key === 'then') return (resolve: (value: Response) => void) => resolve(response)
          return () => query()
        },
      },
    )
  const session = signedIn ? { user: { id: 'user-1' } } : null
  const client = {
    auth: { getSession: async () => ({ data: { session }, error: null }) },
    rpc: () => query(),
    from: () => query(),
  }
  return createSupabaseImportRepository(client as unknown as GymSupabaseClient)
}

const PLAN: ImportPlan = {
  workouts: [
    {
      date: '2026-03-02',
      notes: null,
      exercises: [{ exerciseId: 'bench', sets: [{ setNumber: 1, weightLb: 100, reps: 5, rpe: null, isWarmup: false }] }],
    },
  ],
  summary: { workoutCount: 1, setCount: 1, exerciseCount: 1, heaviestWeightLb: 100, firstDate: '2026-03-02', lastDate: '2026-03-02' },
  clashDates: [],
}

const failure = (code: string) => ({ data: null, error: { code, message: 'refused' } })

describe('Supabase import repository', () => {
  it('returns the import id and counts', async () => {
    const repo = repositoryAnswering({ data: { import_id: 'import-1', workout_count: 1, set_count: 1 }, error: null })

    expect(await repo.importWorkouts(PLAN, null, 'UTC')).toEqual({ ok: true, importId: 'import-1', workoutCount: 1, setCount: 1 })
  })

  it('classifies failures', async () => {
    const result = (response: Response) => repositoryAnswering(response).importWorkouts(PLAN, 'log.csv', 'UTC')

    expect(await result(failure(''))).toEqual({ ok: false, error: 'network' })
    expect(await result(failure('23503'))).toEqual({ ok: false, error: 'unknown-exercise' })
    expect(await result(failure('22023'))).toEqual({ ok: false, error: 'invalid-input' })
    expect(await result(failure('XX000'))).toEqual({ ok: false, error: 'unknown' })
  })

  it('refuses an empty plan and a signed-out user without calling the server', async () => {
    const empty = { ...PLAN, workouts: [] }

    expect(await repositoryAnswering(failure('XX000')).importWorkouts(empty, null, 'UTC')).toEqual({ ok: false, error: 'invalid-input' })
    expect(await repositoryAnswering(failure('XX000'), false).importWorkouts(PLAN, null, 'UTC')).toEqual({
      ok: false,
      error: 'not-signed-in',
    })
  })

  it('classifies undo results', async () => {
    const undo = (response: Response, signedIn = true) => repositoryAnswering(response, signedIn).undo('import-1')

    expect(await undo({ data: [{ id: 'import-1' }], error: null })).toEqual({ ok: true })
    expect(await undo({ data: [], error: null })).toEqual({ ok: false, error: 'not-found' })
    expect(await undo(failure('22P02'))).toEqual({ ok: false, error: 'not-found' })
    expect(await undo(failure(''))).toEqual({ ok: false, error: 'network' })
    expect(await undo(failure('XX000'))).toEqual({ ok: false, error: 'unknown' })
    expect(await undo({ data: [], error: null }, false)).toEqual({ ok: false, error: 'not-signed-in' })
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseExportRepository } from './supabaseExportRepository.ts'
import type { ExportRows } from '../../domain/index.ts'

// A date far from real use, so the dedicated test account never collides with anything meaningful.
const DAY = '2000-03-01'

describe('ExportRepository', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aExerciseId: string
  let aBodyWeightId: string

  async function fetchRows(user: SignedInTestUser, pageSize?: number): Promise<ExportRows> {
    const result = await createSupabaseExportRepository(user.client, { pageSize }).fetchAll()
    if (!result.ok) throw new Error(`Export fetch failed: ${result.error}`)
    return result.rows
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    const exercise = await a.client
      .from('exercises')
      .insert({ owner_id: a.session.userId, name: 'Contract test: export curl', primary_muscles: ['biceps'], archived_at: '2026-01-01T00:00:00+00:00' })
      .select('id')
      .single()
    if (exercise.error) throw new Error(exercise.error.message)
    aExerciseId = exercise.data.id
    const bodyWeight = await a.client
      .from('body_weights')
      .insert({ user_id: a.session.userId, measured_on: DAY, weight_lb: 181.4 })
      .select('id')
      .single()
    if (bodyWeight.error) throw new Error(bodyWeight.error.message)
    aBodyWeightId = bodyWeight.data.id
  })

  afterAll(async () => {
    await a.client.from('body_weights').delete().eq('id', aBodyWeightId)
    await a.client.from('exercises').delete().eq('id', aExerciseId)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it("returns the user's own rows with every column, archived customs and built-ins included", async () => {
    const rows = await fetchRows(a)

    expect(rows.user).toEqual({ id: a.session.userId, email: a.session.email })
    expect(rows.profiles).toEqual([{ id: a.session.userId, created_at: expect.any(String) }])
    expect(rows.body_weights).toContainEqual({ id: aBodyWeightId, user_id: a.session.userId, measured_on: DAY, weight_lb: 181.4 })
    expect(rows.exercises).toContainEqual(
      expect.objectContaining({ id: aExerciseId, owner_id: a.session.userId, archived_at: expect.any(String) }),
    )
    expect(rows.exercises.some((exercise) => exercise.owner_id === null)).toBe(true)
  })

  it("never returns another user's rows", async () => {
    const rows = await fetchRows(b)

    expect(rows.profiles.map((profile) => profile.id)).toEqual([b.session.userId])
    expect(rows.body_weights.map((entry) => entry.id)).not.toContain(aBodyWeightId)
    expect(rows.exercises.map((exercise) => exercise.id)).not.toContain(aExerciseId)
    const owners = new Set(rows.exercises.map((exercise) => exercise.owner_id))
    expect(owners.has(a.session.userId)).toBe(false)
  })

  it('pages past the row limit without dropping or repeating rows', async () => {
    // Built-ins only: other contract tests may write the test users' own rows between the two fetches.
    const builtIns = (rows: ExportRows) => rows.exercises.filter((exercise) => exercise.owner_id === null)
    const whole = builtIns(await fetchRows(a))
    const paged = builtIns(await fetchRows(a, 7))

    expect(paged.length).toBeGreaterThan(7)
    expect(paged).toEqual(whole)
  })
})

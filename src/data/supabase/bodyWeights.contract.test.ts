import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { newTestClient, signInAs, type SignedInTestUser } from './contractTestClients.ts'
import { createSupabaseBodyWeightRepository } from './supabaseBodyWeightRepository.ts'
import type { BodyWeightRepository } from '../bodyWeightRepository.ts'

// Dates far from real use, so the dedicated test accounts never collide with anything meaningful.
const day1 = '2000-01-01'
const day2 = '2000-01-02'

describe('body weights', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let aRepo: BodyWeightRepository
  let bRepo: BodyWeightRepository

  /** Removes every body weight row the test users can see (only their own, through RLS). */
  async function cleanUp(): Promise<void> {
    await a.client.from('body_weights').delete().eq('user_id', a.session.userId)
    await b.client.from('body_weights').delete().eq('user_id', b.session.userId)
  }

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    aRepo = createSupabaseBodyWeightRepository(a.client)
    bRepo = createSupabaseBodyWeightRepository(b.client)
    await cleanUp()
  })

  afterEach(cleanUp)

  afterAll(async () => {
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it('a saved body weight is listed back in pounds as entered', async () => {
    const saved = await aRepo.save(day1, 181.4)

    expect(saved).toMatchObject({ ok: true, entry: { measuredOn: day1, weightLb: 181.4 } })
    expect(await aRepo.list()).toEqual([{ id: expect.any(String), measuredOn: day1, weightLb: 181.4 }])
  })

  it('saving twice on the same date leaves one entry with the second value', async () => {
    await aRepo.save(day1, 180)
    const second = await aRepo.save(day1, 182.5)

    expect(second).toMatchObject({ ok: true, entry: { measuredOn: day1, weightLb: 182.5 } })
    expect(await aRepo.list()).toEqual([{ id: expect.any(String), measuredOn: day1, weightLb: 182.5 }])
  })

  it('lists entries oldest date first', async () => {
    await aRepo.save(day2, 179)
    await aRepo.save(day1, 180)

    const dates = (await aRepo.list()).map((entry) => entry.measuredOn)
    expect(dates).toEqual([day1, day2])
  })

  // 9999.999 passes the client-side range check but rounds to 10000.00, which overflows numeric(6, 2).
  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, 10000, 123456, 9999.999])(
    'a body weight of %s lb is rejected',
    async (weightLb) => {
      const result = await aRepo.save(day1, weightLb)

      expect(result).toEqual({ ok: false, error: 'invalid-weight' })
      expect(await aRepo.list()).toEqual([])
    },
  )

  it('two users can each log a body weight on the same date', async () => {
    await aRepo.save(day1, 180)
    const bSaved = await bRepo.save(day1, 150)

    expect(bSaved.ok).toBe(true)
    expect(await aRepo.list()).toEqual([{ id: expect.any(String), measuredOn: day1, weightLb: 180 }])
  })

  it("B cannot read A's body weight", async () => {
    await aRepo.save(day1, 180)

    expect(await bRepo.list()).toEqual([])
    const { data, error } = await b.client.from('body_weights').select('id').eq('user_id', a.session.userId)
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it("B cannot update or delete A's body weight", async () => {
    await aRepo.save(day1, 180)

    const updated = await b.client
      .from('body_weights')
      .update({ weight_lb: 999 })
      .eq('user_id', a.session.userId)
      .select('id')
    expect(updated.data ?? []).toEqual([])
    const deleted = await b.client.from('body_weights').delete().eq('user_id', a.session.userId).select('id')
    expect(deleted.data ?? []).toEqual([])

    expect(await aRepo.list()).toEqual([{ id: expect.any(String), measuredOn: day1, weightLb: 180 }])
  })

  it("B cannot write a body weight into A's log, even with an upsert on A's date", async () => {
    await aRepo.save(day1, 180)

    const inserted = await b.client
      .from('body_weights')
      .insert({ user_id: a.session.userId, measured_on: day2, weight_lb: 200 })
    expect(inserted.error).not.toBeNull()
    const upserted = await b.client
      .from('body_weights')
      .upsert({ user_id: a.session.userId, measured_on: day1, weight_lb: 999 }, { onConflict: 'user_id,measured_on' })
    expect(upserted.error).not.toBeNull()

    expect(await aRepo.list()).toEqual([{ id: expect.any(String), measuredOn: day1, weightLb: 180 }])
  })

  it('a signed-out client cannot read any body weight', async () => {
    await aRepo.save(day1, 180)

    const { data } = await newTestClient().from('body_weights').select('id')
    expect(data ?? []).toEqual([])
  })

  it('a deleted body weight is no longer listed', async () => {
    await aRepo.save(day2, 179)
    const saved = await aRepo.save(day1, 180)
    if (!saved.ok) throw new Error('setup save failed')

    expect(await aRepo.delete(saved.entry.id)).toEqual({ ok: true })
    expect(await aRepo.list()).toEqual([{ id: expect.any(String), measuredOn: day2, weightLb: 179 }])
  })

  it('deleting an entry that is already gone is ok', async () => {
    const saved = await aRepo.save(day1, 180)
    if (!saved.ok) throw new Error('setup save failed')

    await aRepo.delete(saved.entry.id)
    expect(await aRepo.delete(saved.entry.id)).toEqual({ ok: true })
    expect(await aRepo.list()).toEqual([])
  })

  it("B cannot delete A's body weight through the repository", async () => {
    const saved = await aRepo.save(day1, 180)
    if (!saved.ok) throw new Error('setup save failed')

    await bRepo.delete(saved.entry.id)

    expect(await aRepo.list()).toEqual([{ id: saved.entry.id, measuredOn: day1, weightLb: 180 }])
  })

  it('a signed-out client cannot delete a body weight', async () => {
    const saved = await aRepo.save(day1, 180)
    if (!saved.ok) throw new Error('setup save failed')

    const result = await createSupabaseBodyWeightRepository(newTestClient()).delete(saved.entry.id)

    expect(result).toEqual({ ok: false, error: 'not-signed-in' })
    expect(await aRepo.list()).toEqual([{ id: saved.entry.id, measuredOn: day1, weightLb: 180 }])
  })

  it('a signed-out client cannot save a body weight', async () => {
    const result = await createSupabaseBodyWeightRepository(newTestClient()).save(day1, 180)

    expect(result).toEqual({ ok: false, error: 'not-signed-in' })
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newTestClient, signInAs, type SignedInTestUser } from './contractTestClients.ts'

describe('exercises', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser
  let customId: string

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
    const { data, error } = await a.client
      .from('exercises')
      .insert({ owner_id: a.session.userId, name: 'Contract test: custom curl', primary_muscles: ['biceps'] })
      .select('id')
      .single()
    if (error) throw new Error(`Could not create A's custom exercise: ${error.message}`)
    customId = data.id
  })

  afterAll(async () => {
    await a.client.from('exercises').delete().eq('id', customId)
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it('the owner reads their custom exercise as active and not compound by default', async () => {
    const { data, error } = await a.client
      .from('exercises')
      .select('name, primary_muscles, is_compound, archived_at')
      .eq('id', customId)

    expect(error).toBeNull()
    expect(data).toEqual([
      { name: 'Contract test: custom curl', primary_muscles: ['biceps'], is_compound: false, archived_at: null },
    ])
  })

  it("B cannot read A's custom exercise", async () => {
    const { data, error } = await b.client.from('exercises').select('id').eq('id', customId)

    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it("B cannot update or delete A's custom exercise", async () => {
    const update = await b.client.from('exercises').update({ name: 'Hijacked' }).eq('id', customId).select('id')
    const del = await b.client.from('exercises').delete().eq('id', customId).select('id')

    expect(update.data ?? []).toEqual([])
    expect(del.data ?? []).toEqual([])
    const after = await a.client.from('exercises').select('name').eq('id', customId)
    expect(after.data).toEqual([{ name: 'Contract test: custom curl' }])
  })

  it('B cannot create a custom exercise owned by A', async () => {
    const { data, error } = await b.client
      .from('exercises')
      .insert({ owner_id: a.session.userId, name: 'Contract test: planted' })
      .select('id')

    expect(error).not.toBeNull()
    expect(data).toBeNull()
  })

  it('the owner can archive their custom exercise', async () => {
    const archivedAt = '2026-01-02T03:04:05+00:00'

    const { data, error } = await a.client
      .from('exercises')
      .update({ archived_at: archivedAt })
      .eq('id', customId)
      .select('archived_at')

    expect(error).toBeNull()
    expect(data).toEqual([{ archived_at: archivedAt }])
    await a.client.from('exercises').update({ archived_at: null }).eq('id', customId)
  })

  describe.each(['A', 'B'] as const)('built-ins, as user %s', (user) => {
    const current = (): SignedInTestUser => (user === 'A' ? a : b)

    it('reads built-ins without error', async () => {
      const { data, error } = await current().client.from('exercises').select('id').is('owner_id', null)

      expect(error).toBeNull()
      expect(Array.isArray(data)).toBe(true)
    })

    it('cannot create a built-in', async () => {
      const { data, error } = await current()
        .client.from('exercises')
        .insert({ owner_id: null, name: 'Contract test: fake built-in' })
        .select('id')

      expect(error).not.toBeNull()
      expect(data).toBeNull()
    })

    it('cannot update or delete any built-in', async () => {
      // Rewrites archived_at as it already is, so even a policy bug would not change the library.
      const update = await current()
        .client.from('exercises')
        .update({ archived_at: null })
        .is('owner_id', null)
        .is('archived_at', null)
        .select('id')
      const del = await current().client.from('exercises').delete().is('owner_id', null).select('id')

      expect(update.data ?? []).toEqual([])
      expect(del.data ?? []).toEqual([])
    })
  })

  it('the owner cannot turn their custom exercise into a built-in', async () => {
    const { error } = await a.client.from('exercises').update({ owner_id: null }).eq('id', customId)

    expect(error).not.toBeNull()
    const after = await a.client.from('exercises').select('id').eq('id', customId)
    expect(after.data).toEqual([{ id: customId }])
  })

  it('a signed-out client cannot read any exercise', async () => {
    const { data } = await newTestClient().from('exercises').select('id')

    expect(data ?? []).toEqual([])
  })
})

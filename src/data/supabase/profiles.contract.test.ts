import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newTestClient, signInAs, type SignedInTestUser } from './contractTestClients.ts'

describe('profiles', () => {
  let a: SignedInTestUser
  let b: SignedInTestUser

  beforeAll(async () => {
    a = await signInAs('A')
    b = await signInAs('B')
  })

  afterAll(async () => {
    await a.auth.signOut()
    await b.auth.signOut()
  })

  it.each(['A', 'B'] as const)('test account %s has its own profile row', async (user) => {
    const { client, session } = user === 'A' ? a : b

    const { data, error } = await client.from('profiles').select('id')

    expect(error).toBeNull()
    expect(data).toEqual([{ id: session.userId }])
  })

  it("B cannot read A's profile", async () => {
    const { data, error } = await b.client.from('profiles').select('id').eq('id', a.session.userId)

    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it('a user can update their own profile', async () => {
    const own = await a.client.from('profiles').select('created_at').single()
    expect(own.error).toBeNull()

    // Writes the current value back, so A's row is left as it was.
    const { data, error } = await a.client
      .from('profiles')
      .update({ created_at: own.data?.created_at })
      .eq('id', a.session.userId)
      .select('id')

    expect(error).toBeNull()
    expect(data).toEqual([{ id: a.session.userId }])
  })

  it("B cannot update A's profile", async () => {
    const before = await a.client.from('profiles').select('created_at').single()

    const { data } = await b.client
      .from('profiles')
      .update({ created_at: '2000-01-01T00:00:00Z' })
      .eq('id', a.session.userId)
      .select('id')

    expect(data ?? []).toEqual([])
    const after = await a.client.from('profiles').select('created_at').single()
    expect(after.data).toEqual(before.data)
  })

  it('a signed-out client cannot read any profile', async () => {
    const { data } = await newTestClient().from('profiles').select('id')

    expect(data ?? []).toEqual([])
  })
})

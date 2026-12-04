import { describe, expect, it } from 'vitest'
import { createSupabaseAuthRepository } from './supabaseAuthRepository.ts'
import { newTestClient, testCredentials } from './contractTestClients.ts'

describe('auth repository against the hosted project', () => {
  it('signs in with valid credentials and returns a session for that email', async () => {
    const auth = createSupabaseAuthRepository(newTestClient())
    const { email, password } = testCredentials('A')

    const result = await auth.signIn(email, password)

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.session.email).toBe(email.toLowerCase())
    await auth.signOut()
  })

  it('reports invalid-credentials for a wrong password', async () => {
    const auth = createSupabaseAuthRepository(newTestClient())
    const { email } = testCredentials('A')

    const result = await auth.signIn(email, 'definitely-not-the-password')

    expect(result).toEqual({ ok: false, error: 'invalid-credentials' })
  })

  it('exposes the current session until sign-out', async () => {
    const auth = createSupabaseAuthRepository(newTestClient())
    const { email, password } = testCredentials('A')
    expect(await auth.getSession()).toEqual({ ok: true, session: null })

    const result = await auth.signIn(email, password)
    expect(await auth.getSession()).toEqual({ ok: true, session: result.ok ? result.session : 'sign-in failed' })

    expect(await auth.signOut()).toEqual({ ok: true })
    expect(await auth.getSession()).toEqual({ ok: true, session: null })
  })

  it('notifies subscribers on sign-in and sign-out, until unsubscribed', async () => {
    const auth = createSupabaseAuthRepository(newTestClient())
    const { email, password } = testCredentials('A')
    const seen: (string | null)[] = []
    const unsubscribe = auth.onSessionChange((session) => seen.push(session?.email ?? null))

    await auth.signIn(email, password)
    await auth.signOut()
    unsubscribe()
    await auth.signIn(email, password)
    await auth.signOut()

    expect(seen.filter((e) => e !== null)).toEqual([email.toLowerCase()])
    expect(seen.at(-1)).toBeNull()
  })
})

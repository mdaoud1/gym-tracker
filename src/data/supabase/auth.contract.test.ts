import { describe, expect, it } from 'vitest'
import { createSupabaseAuthRepository } from './supabaseAuthRepository.ts'
import { newTestClient, signInAs, testCredentials } from './contractTestClients.ts'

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

describe('changing the password against the hosted project', () => {
  it('reports same-password when the new password is the current one', async () => {
    const { auth } = await signInAs('A')
    const { password } = testCredentials('A')

    expect(await auth.setPassword(password)).toEqual({ ok: false, error: 'same-password' })
    await auth.signOut()
  })

  it('sets a new password that signs in, then restores the original', async () => {
    const { auth } = await signInAs('A')
    const { email, password } = testCredentials('A')
    const temporary = `temp-${crypto.randomUUID()}`
    try {
      expect(await auth.setPassword(temporary)).toEqual({ ok: true })
      // Still signed in on this device after the change.
      expect(await auth.getSession()).toMatchObject({ ok: true, session: { email: email.toLowerCase() } })

      const other = createSupabaseAuthRepository(newTestClient())
      expect((await other.signIn(email, temporary)).ok).toBe(true)
      await other.signOut()
    } finally {
      const restored = await auth.setPassword(password)
      // same-password means the change never happened, so there is nothing to restore.
      if (!restored.ok && restored.error !== 'same-password') {
        throw new Error(`Could not restore test user A's password: ${restored.error}`)
      }
      await auth.signOut()
    }
  })
})

describe('email links against the hosted project', () => {
  it('reports expired-or-used for a token hash the server never issued', async () => {
    const auth = createSupabaseAuthRepository(newTestClient())

    expect(await auth.verifyEmailLink({ kind: 'recovery', tokenHash: `garbage-${crypto.randomUUID()}` })).toEqual({ ok: false, error: 'expired-or-used' })
    expect(await auth.verifyEmailLink({ kind: 'invite', tokenHash: `garbage-${crypto.randomUUID()}` })).toEqual({ ok: false, error: 'expired-or-used' })
  })
})

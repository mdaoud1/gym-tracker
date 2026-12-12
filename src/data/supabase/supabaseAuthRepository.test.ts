// Failure paths the hosted project can't produce on demand (offline, server down), driven through a
// fake Supabase auth client. The happy paths are covered against the real project in auth.contract.test.ts.
import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
  AuthWeakPasswordError,
  type AuthChangeEvent,
  type AuthError,
  type Session,
} from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import type { GymSupabaseClient } from './client.ts'
import { createSupabaseAuthRepository } from './supabaseAuthRepository.ts'

type FakeAuth = Partial<GymSupabaseClient['auth']>

function repositoryWith(auth: FakeAuth) {
  return createSupabaseAuthRepository({ auth } as unknown as GymSupabaseClient)
}

const storedSession = { user: { id: 'user-1', email: 'lifter@example.com' } } as Session
const offline = () => new AuthRetryableFetchError('Failed to fetch', 0)

describe('looking up the session at launch', () => {
  it('reports offline, not signed out, when an expired session cannot be refreshed for lack of network', async () => {
    const auth = repositoryWith({
      getSession: async () => ({ data: { session: null }, error: offline() }),
    })

    expect(await auth.getSession()).toEqual({ ok: false, error: 'network' })
  })

  it('reports signed out when the stored session was rejected by the server', async () => {
    const auth = repositoryWith({
      getSession: async () => ({ data: { session: null }, error: new AuthApiError('Invalid Refresh Token', 400, 'refresh_token_not_found') }),
    })

    expect(await auth.getSession()).toEqual({ ok: true, session: null })
  })

  it('session listeners are not told "signed out" when the launch lookup fails offline', () => {
    type Callback = (event: AuthChangeEvent, session: Session | null) => void
    let emit: Callback = () => {}
    const auth = repositoryWith({
      onAuthStateChange: ((callback: Callback) => {
        emit = callback
        return { data: { subscription: { unsubscribe: () => {} } } }
      }) as unknown as GymSupabaseClient['auth']['onAuthStateChange'],
    })
    const seen: (string | null)[] = []
    auth.onSessionChange((session) => seen.push(session?.email ?? null))

    // Supabase reports a failed launch lookup as an initial null session.
    emit('INITIAL_SESSION', null)
    emit('TOKEN_REFRESHED', storedSession)

    expect(seen).toEqual(['lifter@example.com'])
  })
})

describe('signing out', () => {
  it('reports a network failure when the server is unreachable and this device is still signed in', async () => {
    const auth = repositoryWith({
      signOut: async () => ({ error: offline() }),
      getSession: async () => ({ data: { session: storedSession }, error: null }),
    })

    expect(await auth.signOut()).toEqual({ ok: false, error: 'network' })
  })

  it('succeeds when this device is signed out even though the server could not be told', async () => {
    const auth = repositoryWith({
      signOut: async () => ({ error: offline() }),
      getSession: async () => ({ data: { session: null }, error: null }),
    })

    expect(await auth.signOut()).toEqual({ ok: true })
  })
})

describe('setting a new password', () => {
  function repositoryWhereUpdateUserFails(error: AuthError) {
    return repositoryWith({
      updateUser: (async () => ({ data: { user: null }, error })) as unknown as GymSupabaseClient['auth']['updateUser'],
    })
  }

  it.each([
    ['weak-password', new AuthWeakPasswordError('Password is known to be weak', 422, ['pwned'])],
    ['same-password', new AuthApiError('New password should be different from the old password.', 422, 'same_password')],
    ['not-signed-in', new AuthSessionMissingError()],
    ['not-signed-in', new AuthApiError('Session from session_id claim in JWT does not exist', 403, 'session_not_found')],
    ['network', offline()],
    ['unknown', new AuthApiError('Something broke', 500, 'unexpected_failure')],
  ] as const)('reports %s', async (expected, error) => {
    expect(await repositoryWhereUpdateUserFails(error).setPassword('new-password-1')).toEqual({ ok: false, error: expected })
  })

  it('sends the new password for the current user', async () => {
    const sent: unknown[] = []
    const auth = repositoryWith({
      updateUser: (async (attributes: unknown) => {
        sent.push(attributes)
        return { data: { user: storedSession.user }, error: null }
      }) as unknown as GymSupabaseClient['auth']['updateUser'],
    })

    expect(await auth.setPassword('new-password-1')).toEqual({ ok: true })
    expect(sent).toEqual([{ password: 'new-password-1' }])
  })
})

describe('verifying an email link', () => {
  function repositoryWhereVerifyOtpFails(error: AuthError) {
    return repositoryWith({
      verifyOtp: (async () => ({ data: { user: null, session: null }, error })) as unknown as GymSupabaseClient['auth']['verifyOtp'],
    })
  }

  it.each([
    ['expired-or-used', new AuthApiError('Email link is invalid or has expired', 403, 'otp_expired')],
    ['expired-or-used', new AuthApiError('Invite not found', 404, 'invite_not_found')],
    ['expired-or-used', new AuthApiError('User not found', 404, 'user_not_found')],
    ['network', offline()],
    ['unknown', new AuthApiError('Something broke', 500, 'unexpected_failure')],
  ] as const)('reports %s', async (expected, error) => {
    expect(await repositoryWhereVerifyOtpFails(error).verifyEmailLink({ kind: 'recovery', tokenHash: 'hash' })).toEqual({ ok: false, error: expected })
  })

  it.each(['invite', 'recovery'] as const)('verifies a %s link by its token hash and returns the link user\'s session', async (kind) => {
    const sent: unknown[] = []
    const auth = repositoryWith({
      verifyOtp: (async (params: unknown) => {
        sent.push(params)
        return { data: { user: storedSession.user, session: storedSession }, error: null }
      }) as unknown as GymSupabaseClient['auth']['verifyOtp'],
    })

    expect(await auth.verifyEmailLink({ kind, tokenHash: 'hash-1' })).toEqual({
      ok: true,
      session: { userId: 'user-1', email: 'lifter@example.com' },
    })
    expect(sent).toEqual([{ token_hash: 'hash-1', type: kind }])
  })

  it('reports unknown when the server verifies the link but returns no session', async () => {
    const auth = repositoryWith({
      verifyOtp: (async () => ({ data: { user: storedSession.user, session: null }, error: null })) as unknown as GymSupabaseClient['auth']['verifyOtp'],
    })

    expect(await auth.verifyEmailLink({ kind: 'invite', tokenHash: 'hash-1' })).toEqual({ ok: false, error: 'unknown' })
  })
})

describe('asking for a password reset email', () => {
  function repositoryWhereResetFails(error: AuthError) {
    return repositoryWith({
      resetPasswordForEmail: (async () => ({ data: null, error })) as unknown as GymSupabaseClient['auth']['resetPasswordForEmail'],
    })
  }

  it('asks for the email with the reset link pointing back at the app, and reports ok', async () => {
    const sent: unknown[] = []
    const auth = createSupabaseAuthRepository(
      {
        auth: {
          resetPasswordForEmail: async (email: string, options: unknown) => {
            sent.push([email, options])
            return { data: {}, error: null }
          },
        },
      } as unknown as GymSupabaseClient,
      { passwordResetRedirectTo: 'https://gym.example.com' },
    )

    expect(await auth.sendPasswordReset('lifter@example.com')).toEqual({ ok: true })
    expect(sent).toEqual([['lifter@example.com', { redirectTo: 'https://gym.example.com' }]])
  })

  it.each([
    ['rate-limited', new AuthApiError('For security purposes, you can only request this after 42 seconds.', 429, 'over_email_send_rate_limit')],
    ['rate-limited', new AuthApiError('Request rate limit reached', 429, 'over_request_rate_limit')],
    ['rate-limited', new AuthApiError('Too many requests', 429, undefined)],
    ['network', offline()],
    ['unknown', new AuthApiError('Something broke', 500, 'unexpected_failure')],
  ] as const)('reports %s', async (expected, error) => {
    expect(await repositoryWhereResetFails(error).sendPasswordReset('lifter@example.com')).toEqual({ ok: false, error: expected })
  })
})

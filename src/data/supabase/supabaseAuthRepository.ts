import { isAuthRetryableFetchError, type AuthError, type Session } from '@supabase/supabase-js'
import type { AuthRepository, AuthSession, SignInError } from '../authRepository.ts'
import type { GymSupabaseClient } from './client.ts'

function toSignInError(error: AuthError): SignInError {
  if (error.code === 'invalid_credentials') return 'invalid-credentials'
  if (isAuthRetryableFetchError(error)) return 'network'
  return 'unknown'
}

function toAuthSession(session: Session): AuthSession {
  return { userId: session.user.id, email: session.user.email ?? '' }
}

export function createSupabaseAuthRepository(client: GymSupabaseClient): AuthRepository {
  return {
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password })
      if (error) return { ok: false, error: toSignInError(error) }
      if (!data.session) return { ok: false, error: 'unknown' }
      return { ok: true, session: toAuthSession(data.session) }
    },

    async signOut() {
      // Local scope: signs out this device only, not the user's other devices.
      await client.auth.signOut({ scope: 'local' })
    },

    async getSession() {
      const { data } = await client.auth.getSession()
      return data.session ? toAuthSession(data.session) : null
    },

    onSessionChange(listener) {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        listener(session ? toAuthSession(session) : null)
      })
      return () => data.subscription.unsubscribe()
    },
  }
}

import {
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  isAuthWeakPasswordError,
  type AuthError,
  type Session,
} from '@supabase/supabase-js'
import type {
  AuthRepository,
  AuthSession,
  SendPasswordResetError,
  SetPasswordError,
  SignInError,
  VerifyEmailLinkError,
} from '../authRepository.ts'
import type { GymSupabaseClient } from './client.ts'

/** The ending every error mapper shares: no connection, or something the app has no message for. */
function networkOrUnknown(error: AuthError): 'network' | 'unknown' {
  return isAuthRetryableFetchError(error) ? 'network' : 'unknown'
}

function toSignInError(error: AuthError): SignInError {
  if (error.code === 'invalid_credentials') return 'invalid-credentials'
  return networkOrUnknown(error)
}

function toSetPasswordError(error: AuthError): SetPasswordError {
  if (isAuthWeakPasswordError(error) || error.code === 'weak_password') return 'weak-password'
  if (error.code === 'same_password') return 'same-password'
  if (isAuthSessionMissingError(error) || error.code === 'session_not_found') return 'not-signed-in'
  return networkOrUnknown(error)
}

function toVerifyEmailLinkError(error: AuthError): VerifyEmailLinkError {
  // The server answers otp_expired for an expired, used or unknown token hash; the others are a
  // deleted user or a withdrawn invite, which read the same to the person holding the link.
  if (error.code === 'otp_expired' || error.code === 'invite_not_found' || error.code === 'user_not_found') {
    return 'expired-or-used'
  }
  return networkOrUnknown(error)
}

function toSendPasswordResetError(error: AuthError): SendPasswordResetError {
  // over_email_send_rate_limit: this email asked too recently, or the project's hourly email cap.
  // over_request_rate_limit: too many auth requests from this IP.
  if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit' || error.status === 429) {
    return 'rate-limited'
  }
  return networkOrUnknown(error)
}

function toAuthSession(session: Session): AuthSession {
  return { userId: session.user.id, email: session.user.email ?? '' }
}

export type SupabaseAuthRepositoryOptions = {
  /** Where a reset email's link opens the app (the app's origin). Unset: the project's Site URL. */
  passwordResetRedirectTo?: string
}

export function createSupabaseAuthRepository(
  client: GymSupabaseClient,
  options: SupabaseAuthRepositoryOptions = {},
): AuthRepository {
  return {
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password })
      if (error) return { ok: false, error: toSignInError(error) }
      if (!data.session) return { ok: false, error: 'unknown' }
      return { ok: true, session: toAuthSession(data.session) }
    },

    async signOut() {
      // Local scope: signs out this device only, not the user's other devices.
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (!error) return { ok: true }
      // Supabase drops the local session before asking the server to revoke it, so an error can still
      // mean this device is signed out. It only failed if a session is still stored.
      const { data, error: lookupError } = await client.auth.getSession()
      if (!data.session && !lookupError) return { ok: true }
      return { ok: false, error: networkOrUnknown(error) }
    },

    async getSession() {
      const { data, error } = await client.auth.getSession()
      // Offline with an expired session: Supabase keeps it stored and refreshes once back online.
      if (error && isAuthRetryableFetchError(error)) return { ok: false, error: 'network' }
      // Any other error means the stored session was rejected and removed: signed out.
      return { ok: true, session: data.session ? toAuthSession(data.session) : null }
    },

    async verifyEmailLink({ kind, tokenHash }) {
      // Token-hash verification needs no PKCE verifier, so a link asked for in the installed app still
      // works when iOS opens it in Safari. Supabase stores the new session, replacing any earlier one.
      const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: kind })
      if (error) return { ok: false, error: toVerifyEmailLinkError(error) }
      if (!data.session) return { ok: false, error: 'unknown' }
      return { ok: true, session: toAuthSession(data.session) }
    },

    async sendPasswordReset(email) {
      const { passwordResetRedirectTo: redirectTo } = options
      // The server answers ok for an email with no account too, so who has one is never revealed.
      const { error } = await client.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : {})
      return error ? { ok: false, error: toSendPasswordResetError(error) } : { ok: true }
    },

    async setPassword(newPassword) {
      const { error } = await client.auth.updateUser({ password: newPassword })
      return error ? { ok: false, error: toSetPasswordError(error) } : { ok: true }
    },

    onSessionChange(listener) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        // The launch session comes from getSession(). Supabase emits a failed launch lookup (e.g. offline)
        // as INITIAL_SESSION with null, which must not read as "signed out".
        if (event === 'INITIAL_SESSION') return
        listener(session ? toAuthSession(session) : null)
      })
      return () => data.subscription.unsubscribe()
    },
  }
}

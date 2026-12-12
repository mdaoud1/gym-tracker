import type { AuthLinkKind } from '../domain/index.ts'

/** The signed-in user, as the rest of the app sees it. */
export type AuthSession = {
  userId: string
  email: string
}

/** Why a sign-in failed. */
export type SignInError = 'invalid-credentials' | 'network' | 'unknown'

export type SignInResult =
  | { ok: true; session: AuthSession }
  | { ok: false; error: SignInError }

/** Why a sign-out failed. On failure this device is still signed in. */
export type SignOutError = 'network' | 'unknown'

export type SignOutResult = { ok: true } | { ok: false; error: SignOutError }

/**
 * The persisted session (null when signed out), or `network` when it can't be known yet: a stored
 * session expired and the server is unreachable to refresh it. That is not signed out; retry later.
 */
export type SessionLookupResult = { ok: true; session: AuthSession | null } | { ok: false; error: 'network' }

/** Why a new password wasn't saved. */
export type SetPasswordError = 'weak-password' | 'same-password' | 'not-signed-in' | 'network' | 'unknown'

export type SetPasswordResult = { ok: true } | { ok: false; error: SetPasswordError }

/** Why an invite or reset link didn't sign anyone in. `expired-or-used` also covers a token the server never issued. */
export type VerifyEmailLinkError = 'expired-or-used' | 'network' | 'unknown'

export type VerifyEmailLinkResult = { ok: true; session: AuthSession } | { ok: false; error: VerifyEmailLinkError }

export type AuthRepository = {
  signIn(email: string, password: string): Promise<SignInResult>
  /** Signs this device out. */
  signOut(): Promise<SignOutResult>
  getSession(): Promise<SessionLookupResult>
  /**
   * Uses an invite or reset link's one-time token. On success the link's user is signed in on this
   * device, replacing anyone who was signed in before.
   */
  verifyEmailLink(kind: AuthLinkKind, tokenHash: string): Promise<VerifyEmailLinkResult>
  /** Replaces the signed-in user's password. This device and the user's other devices stay signed in. */
  setPassword(newPassword: string): Promise<SetPasswordResult>
  /**
   * Calls `listener` on every later sign-in/sign-out (not for the session at launch; use `getSession`).
   * Returns an unsubscribe function.
   */
  onSessionChange(listener: (session: AuthSession | null) => void): () => void
}

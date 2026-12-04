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

export type AuthRepository = {
  signIn(email: string, password: string): Promise<SignInResult>
  signOut(): Promise<void>
  /** The persisted session, or null when signed out. */
  getSession(): Promise<AuthSession | null>
  /** Calls `listener` on every sign-in/sign-out. Returns an unsubscribe function. */
  onSessionChange(listener: (session: AuthSession | null) => void): () => void
}

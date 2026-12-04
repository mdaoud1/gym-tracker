import { useState } from 'react'
import type { AuthRepository, AuthSession, SignOutError } from '../data/index.ts'

const errorMessages: Record<SignOutError, string> = {
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: 'Sign-out failed. Please try again.',
}

/** A small sign-out button with the signed-in email under it. */
export function SignOutFooter({ session, auth }: { session: AuthSession; auth: AuthRepository }) {
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<SignOutError | null>(null)

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    try {
      // On success the session listener swaps the app out for the sign-in screen.
      const result = await auth.signOut()
      if (!result.ok) setError(result.error)
    } catch {
      setError('unknown')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <footer className="flex flex-col items-center gap-1 p-4 pt-8">
      {error && (
        <p role="alert" className="text-center text-xs text-red-400">
          {errorMessages[error]}
        </p>
      )}
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="min-h-9 rounded-lg bg-zinc-800 px-3 text-xs font-semibold text-zinc-300 disabled:opacity-60"
      >
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
      <span className="max-w-full truncate text-xs text-zinc-500">{session.email}</span>
    </footer>
  )
}

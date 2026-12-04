import { useState } from 'react'
import type { AuthRepository, AuthSession, SignOutError } from '../data/index.ts'

const errorMessages: Record<SignOutError, string> = {
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: 'Sign-out failed. Please try again.',
}

export function TodayScreen({ session, auth }: { session: AuthSession; auth: AuthRepository }) {
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<SignOutError | null>(null)

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    try {
      // On success the session listener swaps this screen out.
      const result = await auth.signOut()
      if (!result.ok) setError(result.error)
    } catch {
      setError('unknown')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">Today</h1>
        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold disabled:opacity-60"
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
          <span className="max-w-48 truncate text-xs text-zinc-500">{session.email}</span>
        </div>
      </header>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {errorMessages[error]}
        </p>
      )}
      <p className="text-zinc-400">Your next split day will show here.</p>
    </div>
  )
}

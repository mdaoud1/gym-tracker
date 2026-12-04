import { useState } from 'react'
import type { AuthRepository, AuthSession, SignOutError } from '../data/index.ts'

const errorMessages: Record<SignOutError, string> = {
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: 'Sign-out failed. Please try again.',
}

export function HomeScreen({ session, auth }: { session: AuthSession; auth: AuthRepository }) {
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
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-950 p-6 text-zinc-100">
      <h1 className="text-3xl font-bold text-emerald-400">Gym Tracker</h1>
      <p className="text-sm text-zinc-400">
        Signed in as <span className="text-zinc-100">{session.email}</span>
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {errorMessages[error]}
        </p>
      )}
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="rounded-lg bg-zinc-800 px-6 py-3 font-semibold disabled:opacity-60"
      >
        {signingOut ? 'Signing out…' : 'Sign out'}
      </button>
    </main>
  )
}

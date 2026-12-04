import { useState } from 'react'
import type { AuthRepository, AuthSession } from '../data/index.ts'

export function HomeScreen({ session, auth }: { session: AuthSession; auth: AuthRepository }) {
  const [signingOut, setSigningOut] = useState(false)

  async function handleSignOut() {
    setSigningOut(true)
    // On success the session listener swaps this screen out.
    await auth.signOut()
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-950 p-6 text-zinc-100">
      <h1 className="text-3xl font-bold text-emerald-400">Gym Tracker</h1>
      <p className="text-sm text-zinc-400">
        Signed in as <span className="text-zinc-100">{session.email}</span>
      </p>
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

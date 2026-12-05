import { useState } from 'react'
import type { AuthRepository, AuthSession, SignOutError } from '../data/index.ts'

const errorMessages: Record<SignOutError, string> = {
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: 'Sign-out failed. Please try again.',
}

/** The Account screen, opened from the Today header: the signed-in email and Sign out. */
export function AccountScreen({
  session,
  auth,
  onBack,
}: {
  session: AuthSession
  auth: AuthRepository
  onBack: () => void
}) {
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
    <div className="flex flex-col pb-6">
      <div className="flex items-center px-2 pt-2">
        <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
          ‹ Today
        </button>
      </div>
      <div className="flex flex-col gap-6 px-4 pt-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Account</h1>
          <p className="text-sm text-zinc-400">Signed in as</p>
          <p className="truncate font-medium">{session.email}</p>
        </div>
        {/* Export my data (ticket 03) goes here, above Sign out. */}
        <div className="flex flex-col gap-2">
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {errorMessages[error]}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-11 rounded-lg bg-zinc-800 px-4 text-sm font-semibold text-zinc-100 disabled:opacity-60"
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  )
}

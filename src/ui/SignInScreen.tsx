import { useState, type FormEvent } from 'react'
import { DEMO_EMAIL, DEMO_PASSWORD, type AuthRepository, type SignInError } from '../data/index.ts'
import { NETWORK_ERROR_MESSAGE } from './authCopy.ts'

const errorMessages: Record<SignInError, string> = {
  'invalid-credentials': 'Wrong email or password.',
  network: NETWORK_ERROR_MESSAGE,
  unknown: 'Sign-in failed. Please try again.',
}

export function SignInScreen({
  auth,
  initialEmail,
  onForgotPassword,
}: {
  auth: AuthRepository
  initialEmail: string
  /** Opens Forgot password with the email as typed here. */
  onForgotPassword: (email: string) => void
}) {
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<SignInError | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await signIn(email.trim(), password)
  }

  async function signIn(signInEmail: string, signInPassword: string) {
    setSubmitting(true)
    setError(null)
    try {
      // On success the session listener swaps this screen out.
      const result = await auth.signIn(signInEmail, signInPassword)
      if (!result.ok) setError(result.error)
    } catch {
      setError('unknown')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex flex-1 flex-col justify-center bg-zinc-950 p-6 text-zinc-100">
      <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-sm flex-col gap-4">
        <h1 className="text-3xl font-bold text-emerald-400">Gym Tracker</h1>
        <label className="flex flex-col gap-1 text-sm text-zinc-400">
          Email
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-zinc-400">
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {errorMessages[error]}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-emerald-500 py-3 font-semibold text-zinc-950 disabled:opacity-60"
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        <button
          type="button"
          onClick={() => onForgotPassword(email.trim())}
          className="min-h-11 self-center px-2 text-sm font-semibold text-emerald-400"
        >
          Forgot password?
        </button>
        <div className="mt-4 border-t border-zinc-800 pt-6">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void signIn(DEMO_EMAIL, DEMO_PASSWORD)}
            className="w-full rounded-lg py-3 font-semibold text-emerald-400 ring-1 ring-emerald-500/50 disabled:opacity-60"
          >
            Try the demo
          </button>
          <p className="mt-2 text-center text-xs text-zinc-500">Shared account with sample workouts. No sign-up needed.</p>
        </div>
      </form>
    </main>
  )
}

import { useState, type FormEvent } from 'react'
import type { AuthRepository, SendPasswordResetError } from '../data/index.ts'
import { NETWORK_ERROR_MESSAGE } from './authCopy.ts'

const errorMessages: Record<SendPasswordResetError, string> = {
  'rate-limited': 'A reset email was asked for a moment ago. Wait a minute, then try again.',
  network: NETWORK_ERROR_MESSAGE,
  unknown: "Couldn't send the reset email. Please try again.",
}

/** Forgot password: emails a reset link. `onBack` returns to sign-in with the email as typed here. */
export function ForgotPasswordScreen({
  auth,
  initialEmail,
  onBack,
}: {
  auth: AuthRepository
  initialEmail: string
  onBack: (email: string) => void
}) {
  const [email, setEmail] = useState(initialEmail)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<SendPasswordResetError | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setSent(false)
    setError(null)
    try {
      const result = await auth.sendPasswordReset(email.trim())
      if (result.ok) setSent(true)
      else setError(result.error)
    } catch {
      setError('unknown')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex flex-1 flex-col justify-center bg-zinc-950 p-6 text-zinc-100">
      <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-sm flex-col gap-4">
        <div>
          <button
            type="button"
            onClick={() => onBack(email)}
            className="-ml-2 min-h-11 px-2 font-semibold text-emerald-400"
          >
            ‹ Sign in
          </button>
          <h1 className="text-2xl font-bold">Forgot password</h1>
          <p className="text-sm text-zinc-400">We'll email you a link to set a new password.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm text-zinc-400">
          Email
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setSent(false)
              setError(null)
            }}
            className="rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500"
          />
        </label>
        {sent && (
          <p role="status" className="text-sm text-emerald-400">
            If that email has an account, a reset link is on its way.
          </p>
        )}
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
          {submitting ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </main>
  )
}

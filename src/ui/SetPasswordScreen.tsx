import { useState, type FormEvent } from 'react'
import type { AuthRepository, SetPasswordError } from '../data/index.ts'
import { MIN_PASSWORD_LENGTH, validateNewPassword, type NewPasswordFailure } from '../domain/index.ts'

/** Why the screen is open. `invite` and `recovery` (opened from an email link) join in ticket 02. */
export type SetPasswordMode = 'change'

const copy: Record<SetPasswordMode, { title: string; intro: string; back: string }> = {
  change: {
    title: 'Change password',
    intro: 'You stay signed in on this device.',
    back: '‹ Account',
  },
}

const errorMessages: Record<NewPasswordFailure | SetPasswordError, string> = {
  'too-short': `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  mismatch: "The two passwords don't match.",
  'weak-password': 'That password is too easy to guess. Try a longer one.',
  'same-password': "That's your current password. Choose a new one.",
  'not-signed-in': "You've been signed out. Sign in again, then change your password.",
  network: "Couldn't reach the server. Check your connection and try again.",
  unknown: "Couldn't save your password. Please try again.",
}

const inputClass =
  'rounded-lg bg-zinc-900 px-3 py-3 text-base text-zinc-100 outline-none ring-1 ring-zinc-800 focus:ring-emerald-500'

/** Set your password: a new password typed twice. `onDone` runs once it is saved. */
export function SetPasswordScreen({
  mode,
  auth,
  onDone,
  onBack,
}: {
  mode: SetPasswordMode
  auth: AuthRepository
  onDone: () => void
  onBack: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<NewPasswordFailure | SetPasswordError | null>(null)
  const text = copy[mode]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const invalid = validateNewPassword(password, confirm)
    if (invalid) {
      setError(invalid)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const result = await auth.setPassword(password)
      if (result.ok) {
        onDone()
        return
      }
      setError(result.error)
    } catch {
      setError('unknown')
    }
    setSubmitting(false)
  }

  return (
    <div className="flex flex-col pb-6">
      <div className="flex items-center px-2 pt-2">
        <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
          {text.back}
        </button>
      </div>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 px-4 pt-2">
        <div>
          <h1 className="text-2xl font-bold">{text.title}</h1>
          <p className="text-sm text-zinc-400">{text.intro}</p>
        </div>
        <label className="flex flex-col gap-1 text-sm text-zinc-400">
          New password
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError(null)
            }}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-zinc-400">
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value)
              setError(null)
            }}
            className={inputClass}
          />
        </label>
        <p className="text-xs text-zinc-500">At least {MIN_PASSWORD_LENGTH} characters.</p>
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {errorMessages[error]}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="min-h-11 rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 disabled:opacity-60"
        >
          {submitting ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </div>
  )
}

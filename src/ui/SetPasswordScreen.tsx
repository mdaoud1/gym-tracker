import { useState, type FormEvent } from 'react'
import type { AuthRepository, SetPasswordError } from '../data/index.ts'
import { MIN_PASSWORD_LENGTH, validateNewPassword, type NewPasswordFailure } from '../domain/index.ts'

/** Why the screen is open: an invite or reset email link, or Change password on Account. */
export type SetPasswordMode = 'invite' | 'recovery' | 'change'

const copy: Record<SetPasswordMode, { title: string; intro: string; back?: string; notSignedIn: string }> = {
  invite: {
    title: 'Set your password',
    intro: "Welcome to Gym Tracker. Choose a password to finish setting up your account.",
    notSignedIn: 'This invite link has run out. Ask the person who invited you to send a new invite.',
  },
  recovery: {
    title: 'Set your password',
    intro: 'Choose a new password for your account.',
    notSignedIn: 'This reset link has run out. Ask for a new reset email.',
  },
  change: {
    title: 'Change password',
    intro: 'You stay signed in on this device.',
    back: '‹ Account',
    notSignedIn: "You've been signed out. Sign in again, then change your password.",
  },
}

const errorMessages: Record<Exclude<NewPasswordFailure | SetPasswordError, 'not-signed-in'>, string> = {
  'too-short': `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  mismatch: "The two passwords don't match.",
  'weak-password': 'That password is too easy to guess. Try a longer one.',
  'same-password': "That's your current password. Choose a new one.",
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
  /** Shows a back button when given (change mode only: a link's screen has nowhere to go back to). */
  onBack?: () => void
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
      {onBack && (
        <div className="flex items-center px-2 pt-2">
          <button type="button" onClick={onBack} className="min-h-11 px-2 font-semibold text-emerald-400">
            {text.back}
          </button>
        </div>
      )}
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
            {error === 'not-signed-in' ? text.notSignedIn : errorMessages[error]}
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

// Shared by the Splits tab's screens: error messages, styles and the name forms.
import { useState, type FormEvent } from 'react'
import type { SplitWriteError } from '../data/index.ts'
import { validName } from '../domain/index.ts'
import type { SplitChangeResult } from './useSplits.ts'

export const errorMessages: Record<SplitWriteError, string> = {
  'invalid-input': 'Enter a name.',
  'not-found': 'That split no longer exists. Reopen the app to refresh.',
  'not-signed-in': "You're signed out. Sign in again to save changes.",
  unknown: "Couldn't save. Check your connection and try again.",
}

export const splitDayErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That split day no longer exists. Reopen the app to refresh.',
  // Blank names are caught before saving, so this is a reorder of a list that is out of date.
  'invalid-input': 'Your split days changed elsewhere. Reopen the app to refresh.',
}

export const exerciseErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That exercise is no longer on this split day. Reopen the app to refresh.',
  // Targets are validated before saving, so this is a reorder of a list that is out of date.
  'invalid-input': "This split day's exercises changed elsewhere. Reopen the app to refresh.",
}

export const addExerciseErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That split day or exercise no longer exists. Reopen the app to refresh.',
  'invalid-input': "Couldn't add that exercise.",
}

export const TARGET_ERROR = 'Targets are whole numbers from 1 to 99.'


export const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'
export const iconButton = 'min-h-11 min-w-11 rounded-lg bg-zinc-800 text-lg font-semibold disabled:opacity-30'
export const textInput =
  'min-h-11 min-w-0 flex-1 rounded-lg bg-zinc-900 px-3 text-base ring-1 ring-zinc-800 outline-none focus:ring-emerald-500'

/** A one-field "name + submit" form; clears itself after a successful save. */
export function NameForm({
  placeholder,
  submitLabel,
  submit,
  messages,
}: {
  placeholder: string
  submitLabel: string
  submit: (name: string) => Promise<SplitChangeResult>
  messages: Record<SplitWriteError, string>
}) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (validName(name) === null) return setError('invalid-input')
    setSaving(true)
    setError(null)
    const result = await submit(name)
    setSaving(false)
    if (result.ok) setName('')
    else setError(result.error)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          enterKeyHint="done"
          className={textInput}
        />
        <button type="submit" disabled={saving} className={`${button} bg-emerald-600 text-white`}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error === 'invalid-input' ? 'Enter a name.' : messages[error]}
        </p>
      )}
    </form>
  )
}

/** An inline rename form: Save submits a trimmed, non-blank name; Cancel leaves it unchanged. */
export function RenameForm({
  initial,
  label,
  onSave,
  onCancel,
}: {
  initial: string
  label: string
  onSave: (name: string) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [blank, setBlank] = useState(false)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (validName(draft) === null) return setBlank(true)
    onSave(draft)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={label}
          autoFocus
          enterKeyHint="done"
          className={`${textInput} bg-zinc-950 ring-zinc-700`}
        />
        <button type="submit" className={`${button} bg-emerald-600 text-white`}>
          Save
        </button>
        <button type="button" onClick={onCancel} className={`${button} bg-zinc-800`}>
          Cancel
        </button>
      </div>
      {blank && (
        <p role="alert" className="text-sm text-red-400">
          Enter a name.
        </p>
      )}
    </form>
  )
}

export type Mode = 'view' | 'rename' | 'confirm-delete'

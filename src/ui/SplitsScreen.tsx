import { useState, type FormEvent } from 'react'
import type { Split, SplitWriteError } from '../data/index.ts'
import type { SplitActions, SplitChangeResult, SplitsState } from './useSplits.ts'

const errorMessages: Record<SplitWriteError, string> = {
  'invalid-input': 'Enter a name.',
  'not-found': 'That split no longer exists. Reopen the app to refresh.',
  'not-signed-in': "You're signed out. Sign in again to save changes.",
  unknown: "Couldn't save. Check your connection and try again.",
}

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'

export function SplitsScreen({ splits }: { splits: SplitsState }) {
  // A failed delete puts the split back as a new row, so its error is shown here rather than on the row.
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete(split: Split) {
    if (splits.status !== 'ready') return
    setDeleteError(null)
    const result = await splits.remove(split.id)
    if (!result.ok) setDeleteError(`Couldn't delete “${split.name}”. ${errorMessages[result.error]}`)
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Splits</h1>
      {splits.status === 'loading' && <p className="text-zinc-400">Loading splits…</p>}
      {splits.status === 'error' && (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-400">
            Couldn't load your splits. Check your connection and try again.
          </p>
          <button type="button" onClick={splits.retry} className={`${button} bg-zinc-800`}>
            Retry
          </button>
        </div>
      )}
      {splits.status === 'ready' && (
        <>
          <NewSplitForm create={splits.create} />
          {deleteError && (
            <p role="alert" className="text-sm text-red-400">
              {deleteError}
            </p>
          )}
          {splits.splits.length === 0 ? (
            <p className="text-zinc-400">No splits yet. Create one, like PPL or an Arnold split.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {splits.splits.map((split) => (
                <SplitRow key={split.id} split={split} actions={splits} onDelete={() => void handleDelete(split)} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function NewSplitForm({ create }: { create: SplitActions['create'] }) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') return setError('invalid-input')
    setSaving(true)
    setError(null)
    const result = await create(name)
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
          placeholder="New split name"
          aria-label="New split name"
          enterKeyHint="done"
          className="min-h-11 min-w-0 flex-1 rounded-lg bg-zinc-900 px-3 text-base ring-1 ring-zinc-800 outline-none focus:ring-emerald-500"
        />
        <button type="submit" disabled={saving} className={`${button} bg-emerald-600 text-white`}>
          {saving ? 'Saving…' : 'New split'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {errorMessages[error]}
        </p>
      )}
    </form>
  )
}

type Mode = 'view' | 'rename' | 'confirm-delete'

function SplitRow({ split, actions, onDelete }: { split: Split; actions: SplitActions; onDelete: () => void }) {
  const [mode, setMode] = useState<Mode>('view')
  const [draft, setDraft] = useState(split.name)
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function run(change: () => Promise<SplitChangeResult>) {
    setError(null)
    const result = await change()
    if (!result.ok) setError(result.error)
  }

  function handleRename(event: FormEvent) {
    event.preventDefault()
    if (draft.trim() === '') return setError('invalid-input')
    setMode('view')
    if (draft.trim() !== split.name) void run(() => actions.rename(split.id, draft))
  }

  return (
    <li className={`flex flex-col gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ${split.isActive ? 'ring-emerald-600' : 'ring-zinc-800'}`}>
      {mode === 'rename' ? (
        <form onSubmit={handleRename} className="flex gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="Split name"
            autoFocus
            enterKeyHint="done"
            className="min-h-11 min-w-0 flex-1 rounded-lg bg-zinc-950 px-3 text-base ring-1 ring-zinc-700 outline-none focus:ring-emerald-500"
          />
          <button type="submit" className={`${button} bg-emerald-600 text-white`}>
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('view')
              setError(null)
            }}
            className={`${button} bg-zinc-800`}
          >
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-lg font-semibold">{split.name}</p>
          {split.isActive && (
            <span className="shrink-0 rounded-full bg-emerald-600/20 px-2.5 py-1 text-xs font-semibold text-emerald-400">
              Active
            </span>
          )}
        </div>
      )}

      {mode === 'confirm-delete' ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm text-zinc-300">Delete “{split.name}” and its split days? Past workouts are kept.</p>
          <button
            type="button"
            onClick={() => {
              setMode('view')
              onDelete()
            }}
            className={`${button} bg-red-600 text-white`}
          >
            Delete
          </button>
          <button type="button" onClick={() => setMode('view')} className={`${button} bg-zinc-800`}>
            Cancel
          </button>
        </div>
      ) : (
        mode === 'view' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void run(() => actions.setActive(split.isActive ? null : split.id))}
              className={`${button} ${split.isActive ? 'bg-zinc-800' : 'bg-emerald-600 text-white'}`}
            >
              {split.isActive ? 'Make inactive' : 'Set active'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(split.name)
                setError(null)
                setMode('rename')
              }}
              className={`${button} bg-zinc-800`}
            >
              Rename
            </button>
            <button type="button" onClick={() => setMode('confirm-delete')} className={`${button} bg-zinc-800 text-red-400`}>
              Delete
            </button>
          </div>
        )
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {errorMessages[error]}
        </p>
      )}
    </li>
  )
}

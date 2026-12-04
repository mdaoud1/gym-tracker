import { useState, type FormEvent } from 'react'
import type { Split, SplitDay, SplitWriteError } from '../data/index.ts'
import type { SplitActions, SplitChangeResult, SplitsState } from './useSplits.ts'

const errorMessages: Record<SplitWriteError, string> = {
  'invalid-input': 'Enter a name.',
  'not-found': 'That split no longer exists. Reopen the app to refresh.',
  'not-signed-in': "You're signed out. Sign in again to save changes.",
  unknown: "Couldn't save. Check your connection and try again.",
}

const splitDayErrorMessages: Record<SplitWriteError, string> = {
  ...errorMessages,
  'not-found': 'That split day no longer exists. Reopen the app to refresh.',
  // Blank names are caught before saving, so this is a reorder of a list that is out of date.
  'invalid-input': 'Your split days changed elsewhere. Reopen the app to refresh.',
}

const button = 'min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-60'
const iconButton = 'min-h-11 min-w-11 rounded-lg bg-zinc-800 text-lg font-semibold disabled:opacity-30'
const textInput =
  'min-h-11 min-w-0 flex-1 rounded-lg bg-zinc-900 px-3 text-base ring-1 ring-zinc-800 outline-none focus:ring-emerald-500'

export function SplitsScreen({ splits }: { splits: SplitsState }) {
  // The open split stays open across tab switches (this tab stays mounted).
  const [openSplitId, setOpenSplitId] = useState<string | null>(null)
  // A failed delete puts the split back as a new row, so its error is shown here rather than on the row.
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete(split: Split) {
    if (splits.status !== 'ready') return
    setDeleteError(null)
    const result = await splits.remove(split.id)
    if (!result.ok) setDeleteError(`Couldn't delete “${split.name}”. ${errorMessages[result.error]}`)
  }

  const openSplit = splits.status === 'ready' ? splits.splits.find((split) => split.id === openSplitId) : undefined
  if (splits.status === 'ready' && openSplit) {
    return <SplitEditor split={openSplit} actions={splits} onBack={() => setOpenSplitId(null)} />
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
          <NameForm placeholder="New split name" submitLabel="New split" submit={splits.create} messages={errorMessages} />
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
                <SplitRow
                  key={split.id}
                  split={split}
                  actions={splits}
                  onOpen={() => setOpenSplitId(split.id)}
                  onDelete={() => void handleDelete(split)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** A one-field "name + submit" form; clears itself after a successful save. */
function NameForm({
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
    if (name.trim() === '') return setError('invalid-input')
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
function RenameForm({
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
    if (draft.trim() === '') return setBlank(true)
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

type Mode = 'view' | 'rename' | 'confirm-delete'

function SplitRow({
  split,
  actions,
  onOpen,
  onDelete,
}: {
  split: Split
  actions: SplitActions
  onOpen: () => void
  onDelete: () => void
}) {
  const [mode, setMode] = useState<Mode>('view')
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function run(change: () => Promise<SplitChangeResult>) {
    setError(null)
    const result = await change()
    if (!result.ok) setError(result.error)
  }

  return (
    <li className={`flex flex-col gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ${split.isActive ? 'ring-emerald-600' : 'ring-zinc-800'}`}>
      {mode === 'rename' ? (
        <RenameForm
          initial={split.name}
          label="Split name"
          onSave={(name) => {
            setMode('view')
            if (name.trim() !== split.name) void run(() => actions.rename(split.id, name))
          }}
          onCancel={() => setMode('view')}
        />
      ) : (
        <button type="button" onClick={onOpen} className="flex min-h-11 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold">{split.name}</span>
            <span className="block text-sm text-zinc-400">
              {split.days.length === 0
                ? 'No split days yet'
                : split.days.map((day) => day.name).join(' · ')}
            </span>
          </span>
          {split.isActive && (
            <span className="shrink-0 rounded-full bg-emerald-600/20 px-2.5 py-1 text-xs font-semibold text-emerald-400">
              Active
            </span>
          )}
          <span aria-hidden className="shrink-0 text-xl text-zinc-500">
            ›
          </span>
        </button>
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

/** One split opened: its split days in rotation order, each renamable, deletable and movable. */
function SplitEditor({ split, actions, onBack }: { split: Split; actions: SplitActions; onBack: () => void }) {
  // A failed delete puts the split day back as a new row, so its error is shown here rather than on the row.
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function handleDelete(day: SplitDay) {
    setDeleteError(null)
    const result = await actions.removeSplitDay(split.id, day.id)
    if (!result.ok) setDeleteError(`Couldn't delete “${day.name}”. ${splitDayErrorMessages[result.error]}`)
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onBack} className={`${button} -ml-2 bg-transparent px-2 text-emerald-400`}>
          ‹ Splits
        </button>
      </div>
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 flex-1 truncate text-2xl font-bold">{split.name}</h1>
        {split.isActive && (
          <span className="shrink-0 rounded-full bg-emerald-600/20 px-2.5 py-1 text-xs font-semibold text-emerald-400">
            Active
          </span>
        )}
      </div>
      <p className="text-sm text-zinc-400">Split days, in the order you train them. Today suggests the next one.</p>
      <NameForm
        placeholder="New split day name"
        submitLabel="Add day"
        submit={(name) => actions.addSplitDay(split.id, name)}
        messages={splitDayErrorMessages}
      />
      {deleteError && (
        <p role="alert" className="text-sm text-red-400">
          {deleteError}
        </p>
      )}
      {split.days.length === 0 ? (
        <p className="text-zinc-400">No split days yet. Add one, like Push, Pull or Legs.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {split.days.map((day, index) => (
            <SplitDayRow
              key={day.id}
              day={day}
              number={index + 1}
              isFirst={index === 0}
              isLast={index === split.days.length - 1}
              onRename={(name) => actions.renameSplitDay(split.id, day.id, name)}
              onMove={(offset) => actions.moveSplitDay(split.id, day.id, offset)}
              onDelete={() => void handleDelete(day)}
            />
          ))}
        </ol>
      )}
    </div>
  )
}

function SplitDayRow({
  day,
  number,
  isFirst,
  isLast,
  onRename,
  onMove,
  onDelete,
}: {
  day: SplitDay
  number: number
  isFirst: boolean
  isLast: boolean
  onRename: (name: string) => Promise<SplitChangeResult>
  onMove: (offset: -1 | 1) => Promise<SplitChangeResult>
  onDelete: () => void
}) {
  const [mode, setMode] = useState<Mode>('view')
  const [error, setError] = useState<SplitWriteError | null>(null)

  async function run(change: () => Promise<SplitChangeResult>) {
    setError(null)
    const result = await change()
    if (!result.ok) setError(result.error)
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl bg-zinc-900 p-4 ring-1 ring-zinc-800">
      {mode === 'rename' ? (
        <RenameForm
          initial={day.name}
          label="Split day name"
          onSave={(name) => {
            setMode('view')
            if (name.trim() !== day.name) void run(() => onRename(name))
          }}
          onCancel={() => setMode('view')}
        />
      ) : (
        <div className="flex items-center gap-2">
          <span className="w-6 shrink-0 text-sm font-semibold text-zinc-500">{number}</span>
          <p className="min-w-0 flex-1 truncate text-lg font-semibold">{day.name}</p>
          <button
            type="button"
            aria-label={`Move ${day.name} up`}
            disabled={isFirst}
            onClick={() => void run(() => onMove(-1))}
            className={iconButton}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${day.name} down`}
            disabled={isLast}
            onClick={() => void run(() => onMove(1))}
            className={iconButton}
          >
            ↓
          </button>
        </div>
      )}

      {mode === 'confirm-delete' ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm text-zinc-300">Delete “{day.name}” and its exercises? Past workouts are kept.</p>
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
              onClick={() => {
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
          {splitDayErrorMessages[error]}
        </p>
      )}
    </li>
  )
}

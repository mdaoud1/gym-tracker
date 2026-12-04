import { useState } from 'react'
import type { Split, SplitWriteError } from '../data/index.ts'
import { validName } from '../domain/index.ts'
import { button, errorMessages, NameForm, RenameForm, type Mode } from './splitShared.tsx'
import type { SplitActions, SplitChangeResult, SplitsState } from './useSplits.ts'

/** The split list: create, rename, delete and set the active split; tap one to open it. */
export function SplitList({ splits, onOpen }: { splits: SplitsState; onOpen: (splitId: string) => void }) {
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
                  onOpen={() => onOpen(split.id)}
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
            if (validName(name) !== split.name) void run(() => actions.rename(split.id, name))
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

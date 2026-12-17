// Save status of the open workout: the unsaved banner, the per-item "not saved" marker and the
// rejected-write alert. Shared by every item kind (set, exercise, timer, notes).
import type { WorkoutWriteError, WriteTarget } from '../data/index.ts'

/** Shown while any write has failed and not succeeded since. */
export function UnsavedBanner() {
  return (
    <p role="status" className="sticky top-0 z-10 rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-zinc-950">
      Unsaved changes, retrying… Keep the app open.
    </p>
  )
}

/** "Not saved" on an item whose write keeps failing; tapping retries now. */
export function NotSavedMarker({ onRetryNow }: { onRetryNow: () => void }) {
  return (
    <button
      type="button"
      onClick={onRetryNow}
      className="min-h-11 shrink-0 rounded bg-red-500/15 px-2 text-xs font-semibold text-red-400"
    >
      Not saved · Retry
    </button>
  )
}

const ITEM_TEXT: Record<WriteTarget['kind'], string> = {
  set: 'set',
  exercise: 'exercise change',
  timer: 'timer change',
  notes: 'notes change',
  exerciseNotes: 'exercise note',
}

const REJECTION_TEXT: Record<WorkoutWriteError, string> = {
  'invalid-input': 'had invalid values',
  'not-found': 'belongs to something that no longer exists',
  conflict: 'conflicted with another change',
  'not-signed-in': 'needs you to sign in again',
  unknown: 'failed',
}

/** A write the server refused; its change was undone. */
export function RejectionAlert({
  rejection,
  onDismiss,
}: {
  rejection: { target: WriteTarget; error: WorkoutWriteError }
  onDismiss: () => void
}) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">
      <p className="flex-1">
        A {ITEM_TEXT[rejection.target.kind]} wasn't saved: it {REJECTION_TEXT[rejection.error]}. The change was
        undone.
      </p>
      <button type="button" onClick={onDismiss} className="min-h-11 shrink-0 px-2 font-semibold">
        OK
      </button>
    </div>
  )
}

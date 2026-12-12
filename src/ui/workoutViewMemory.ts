// Remembers which exercise card is open and the unsaved set entry drafts of the in-progress workout, so
// they survive iOS reloading or remounting the app after it was backgrounded. Device-local UI state only:
// one workout at a time; a different workout id ignores (and later overwrites) what was stored.
import type { SetDraft } from './setDraft.ts'

const KEY = 'gym-tracker:workout-view'

export type WorkoutViewMemory = {
  workoutId: string
  expandedId: string | null
  /** Entry-row drafts by workout exercise id; absent = showing the prefill. */
  drafts: Record<string, SetDraft>
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function isDraft(value: unknown): value is SetDraft {
  if (typeof value !== 'object' || value === null) return false
  const draft = value as Record<string, unknown>
  return (
    typeof draft.weight === 'string' &&
    typeof draft.reps === 'string' &&
    typeof draft.rpe === 'string' &&
    typeof draft.isWarmup === 'boolean'
  )
}

/** What was stored for this workout, or null when nothing (or something unreadable, or another workout's). */
export function loadWorkoutView(workoutId: string, storage = defaultStorage()): WorkoutViewMemory | null {
  try {
    const raw = storage?.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WorkoutViewMemory>
    if (parsed.workoutId !== workoutId) return null
    const drafts: Record<string, SetDraft> = {}
    for (const [id, draft] of Object.entries(parsed.drafts ?? {})) {
      if (isDraft(draft)) drafts[id] = draft
    }
    return {
      workoutId,
      expandedId: typeof parsed.expandedId === 'string' ? parsed.expandedId : null,
      drafts,
    }
  } catch {
    return null
  }
}

/** Stores the view; storage failures (full, private mode) are ignored: this is a convenience. */
export function saveWorkoutView(view: WorkoutViewMemory, storage = defaultStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(view))
  } catch {
    // Ignored.
  }
}

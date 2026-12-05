// A set's fields as typed, shared by the set entry row and the inline set editor so both parse input,
// clear errors and report failures the same way.
import {
  MAX_WEIGHT_LB,
  MIN_WEIGHT_LB,
  type SetInput,
  type SetInputFailure,
  type SetInputFailureReason,
  type SetInputField,
} from '../domain/index.ts'

/** The weight, reps and RPE fields as typed (RPE blank = none), and the warm-up toggle. */
export type SetDraft = { weight: string; reps: string; rpe: string; isWarmup: boolean }

const FAILURE_TEXT: Record<SetInputField, Partial<Record<SetInputFailureReason, string>>> = {
  weight: {
    outOfRange: `Enter ${MIN_WEIGHT_LB}–${MAX_WEIGHT_LB} lb`,
    tooManyDecimals: 'Up to 2 decimals',
  },
  reps: { outOfRange: 'At least 1 rep', notWholeNumber: 'Whole reps only' },
  rpe: { outOfRange: 'RPE 1–10', notHalfStep: 'Half steps only' },
}

export const setInputClass =
  'min-h-11 w-full min-w-0 rounded-lg bg-zinc-950 text-center text-base font-semibold ring-1 ring-zinc-800 outline-none focus:ring-emerald-500 aria-invalid:ring-red-500'

/** Empty or unparseable text becomes NaN, which validation refuses. A decimal comma is accepted. */
export function toNumber(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text.replace(',', '.'))
}

/** The draft's fields as a set input, for validation and saving. */
export function draftToSetInput(draft: SetDraft): SetInput {
  return {
    weightLb: toNumber(draft.weight),
    reps: toNumber(draft.reps),
    rpe: draft.rpe.trim() === '' ? null : toNumber(draft.rpe),
    isWarmup: draft.isWarmup,
  }
}

/** A draft showing a logged set's values. */
export function draftFromSet(set: SetInput): SetDraft {
  return {
    weight: String(set.weightLb),
    reps: String(set.reps),
    rpe: set.rpe === null ? '' : String(set.rpe),
    isWarmup: set.isWarmup,
  }
}

/** The draft weight as a number for the −/+ step: 0 when blank or unparseable. */
export function draftWeight(draft: SetDraft): number {
  const weight = toNumber(draft.weight)
  return Number.isNaN(weight) ? 0 : weight
}

/** Changes some fields; each changed field's error is cleared (draft keys match the validation fields). */
export function changeDraft(
  draft: SetDraft,
  failures: readonly SetInputFailure[],
  fields: Partial<SetDraft>,
): { draft: SetDraft; failures: SetInputFailure[] } {
  return {
    draft: { ...draft, ...fields },
    failures: failures.filter((failure) => !(failure.field in fields)),
  }
}

/** The message for a field's failure, or null when the field is valid. */
export function failureText(failures: readonly SetInputFailure[], field: SetInputField): string | null {
  const failure = failures.find((candidate) => candidate.field === field)
  return failure ? (FAILURE_TEXT[field][failure.reason] ?? 'Invalid') : null
}

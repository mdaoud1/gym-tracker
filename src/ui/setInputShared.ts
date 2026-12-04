// Shared by the set entry row and the inline set editor, so both parse and report input the same way.
import type { SetInputFailure, SetInputFailureReason, SetInputField } from '../domain/index.ts'

export const FAILURE_TEXT: Record<SetInputField, Partial<Record<SetInputFailureReason, string>>> = {
  weight: {
    outOfRange: 'Enter 0–9999.99 lb',
    tooManyDecimals: 'Up to 2 decimals',
  },
  reps: { outOfRange: 'At least 1 rep', notWholeNumber: 'Whole reps only' },
  rpe: { outOfRange: 'RPE 1–10', notHalfStep: 'Half steps only' },
}

export const setInputClass =
  'min-h-11 w-full min-w-0 rounded-lg bg-zinc-950 text-center text-base font-semibold ring-1 ring-zinc-800 outline-none focus:ring-emerald-500 aria-invalid:ring-red-500'

/** Empty or unparseable text becomes NaN, which validation refuses. */
export function toNumber(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text.replace(',', '.'))
}

/** The message for a field's failure, or null when the field is valid. */
export function failureText(failures: readonly SetInputFailure[], field: SetInputField): string | null {
  const failure = failures.find((candidate) => candidate.field === field)
  return failure ? (FAILURE_TEXT[field][failure.reason] ?? 'Invalid') : null
}

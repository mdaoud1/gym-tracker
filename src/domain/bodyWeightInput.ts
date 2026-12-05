// Body weight input rules: validation before save, mirroring the `body_weights` table checks
// (weight_lb > 0 in numeric(6, 2); measured_on a date). Body weight never feeds lift metrics.
import { hasAtMostTwoDecimals, MAX_WEIGHT_LB } from './setInput.ts'
import type { BodyWeightInput, BodyWeightInputFailure, BodyWeightInputValidation } from './types.ts'

/**
 * `today` is the device's local calendar date as `YYYY-MM-DD` (the domain has no clock).
 * Dates compare as strings: zero-padded `YYYY-MM-DD` sorts chronologically.
 */
export function validateBodyWeightInput(input: BodyWeightInput, today: string): BodyWeightInputValidation {
  const failures: BodyWeightInputFailure[] = []

  if (!(input.weightLb > 0 && input.weightLb <= MAX_WEIGHT_LB)) {
    failures.push({ field: 'weight', reason: 'outOfRange' })
  } else if (!hasAtMostTwoDecimals(input.weightLb)) {
    failures.push({ field: 'weight', reason: 'tooManyDecimals' })
  }

  if (!isCalendarDate(input.measuredOn)) {
    failures.push({ field: 'measuredOn', reason: 'notADate' })
  } else if (input.measuredOn > today) {
    failures.push({ field: 'measuredOn', reason: 'inFuture' })
  }

  return failures.length === 0 ? { ok: true } : { ok: false, failures }
}

/** A real `YYYY-MM-DD` date: Feb 30 and month 13 are not. */
function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

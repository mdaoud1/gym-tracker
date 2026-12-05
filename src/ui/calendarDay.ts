/**
 * A `YYYY-MM-DD` calendar date as epoch ms at UTC midnight of that day. Format it with
 * `timeZone: 'UTC'` so the device's time zone can never shift it onto the neighbouring day.
 */
export function calendarDayUtc(measuredOn: string): number {
  return Date.UTC(Number(measuredOn.slice(0, 4)), Number(measuredOn.slice(5, 7)) - 1, Number(measuredOn.slice(8, 10)))
}

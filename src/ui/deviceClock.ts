/** The device clock: the one source of "now" the UI injects into hooks and workout sessions. */
export const deviceClock = (): Date => new Date()

/** A moment's calendar date in the device's time zone, as `YYYY-MM-DD` (body weight's "today"). */
export function localDate(moment: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`
}

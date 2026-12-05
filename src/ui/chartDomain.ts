/**
 * A y-axis range fitted to the data: 5% room past the lowest and highest value, rounded outward
 * to `step`, never below zero. A single value (or several equal ones) gets one step each side.
 */
export function fittedDomain(values: readonly number[], step = 5): [number, number] {
  if (values.length === 0) return [0, step]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const room = (max - min) * 0.05
  let low = Math.floor((min - room) / step) * step
  let high = Math.ceil((max + room) / step) * step
  if (low === high) {
    low -= step
    high += step
  }
  return [Math.max(0, low), high]
}

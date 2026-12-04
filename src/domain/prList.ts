import { setPrs } from './prs.ts'
import type { HistorySet, PrEntry, PrList, PrType, SetPrs } from './types.ts'

/**
 * The PR list of one exercise, from its full history: exactly the sets that wear badges.
 * Built on the per-set PRs (setPrs), so it never disagrees with them.
 */
export function prList(history: readonly HistorySet[], isCompound: boolean): PrList {
  const prs = setPrs(history, isCompound) // earliest set first
  const holding = (type: PrType) => prs.filter((entry) => entry.held.includes(type))
  // Compound 1RMs stay held as history; the current one is the latest.
  const oneRepMax = holding('oneRepMax').at(-1)
  const heaviest = holding('heaviest')[0]

  return {
    heaviest: heaviest ? toEntry(heaviest) : null,
    oneRepMax: oneRepMax ? toEntry(oneRepMax) : null,
    mostReps: holding('mostReps')
      .map(toEntry)
      .sort((a, b) => b.weightLb - a.weightLb),
    oneRepMaxHistory: isCompound
      ? prs.filter((entry) => entry.achieved.includes('oneRepMax')).map(toEntry)
      : [],
  }
}

function toEntry({ set }: SetPrs): PrEntry {
  return { weightLb: set.weightLb, reps: set.reps, completedAt: set.completedAt }
}

import { summarizeSet } from './history.ts'
import { setPrs } from './prs.ts'
import type { HistorySet, PrList, PrType, SetPrs, SetSummary } from './types.ts'

/**
 * The PR list of one exercise, from its full history: exactly the sets that wear badges.
 * Built on the per-set PRs (setPrs), so it never disagrees with them.
 */
export function prList(history: readonly HistorySet[], isCompound: boolean): PrList {
  const setsWithPrs = setPrs(history, isCompound) // earliest set first
  const holdersOf = (type: PrType) => setsWithPrs.filter((setWithPrs) => setWithPrs.held.includes(type))
  // Compound 1RMs stay held as history; the current one is the latest.
  const oneRepMax = holdersOf('oneRepMax').at(-1)
  const heaviest = holdersOf('heaviest')[0]

  return {
    heaviest: heaviest ? summarize(heaviest) : null,
    oneRepMax: oneRepMax ? summarize(oneRepMax) : null,
    mostReps: holdersOf('mostReps')
      .map(summarize)
      .sort((a, b) => b.weightLb - a.weightLb),
    oneRepMaxHistory: isCompound
      ? setsWithPrs.filter((setWithPrs) => setWithPrs.achieved.includes('oneRepMax')).map(summarize)
      : [],
  }
}

function summarize({ set }: SetPrs): SetSummary {
  return summarizeSet(set)
}

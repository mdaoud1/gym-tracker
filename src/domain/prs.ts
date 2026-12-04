import { compareSetsEarliestFirst } from './ordering.ts'
import type { HistorySet, PrType, SetPrs } from './types.ts'

/**
 * The PRs of every set of one exercise, recomputed from its full history (in-progress
 * workout included), earliest set first. Only working sets are candidates or records to
 * beat; ties never qualify. A set holds a type until a later working set sets that type
 * (most reps: at the same weight), except 1RMs on compound exercises, which are kept.
 */
export function setPrs(history: readonly HistorySet[], isCompound: boolean): SetPrs[] {
  const ordered = [...history].sort(compareSetsEarliestFirst)
  const achievedBySet = new Map<HistorySet, PrType[]>()
  const holderByRecord = new Map<string, HistorySet>()
  let heaviest: number | null = null
  let heaviestSingle: number | null = null
  const mostRepsByWeight = new Map<number, number>()

  for (const set of ordered) {
    const achieved: PrType[] = []
    achievedBySet.set(set, achieved)
    if (set.isWarmup) continue

    if (set.reps === 1 && (heaviestSingle === null || set.weightLb > heaviestSingle)) {
      heaviestSingle = set.weightLb
      achieved.push('oneRepMax')
    }
    if (heaviest === null || set.weightLb > heaviest) {
      heaviest = set.weightLb
      achieved.push('heaviest')
    }
    const mostReps = mostRepsByWeight.get(set.weightLb)
    if (mostReps !== undefined && set.reps > mostReps) achieved.push('mostReps')
    if (mostReps === undefined || set.reps > mostReps) mostRepsByWeight.set(set.weightLb, set.reps)

    for (const type of achieved) holderByRecord.set(recordKey(type, set), set)
  }

  return ordered.map((set) => {
    const achieved = achievedBySet.get(set) ?? []
    const held = achieved.filter(
      (type) =>
        (isCompound && type === 'oneRepMax') || holderByRecord.get(recordKey(type, set)) === set,
    )
    return { set, achieved, held, badge: held[0] ?? null }
  })
}

/** The record a PR of this type competes for: one per type, most reps one per weight. */
function recordKey(type: PrType, set: HistorySet): string {
  return type === 'mostReps' ? `mostReps@${set.weightLb}` : type
}

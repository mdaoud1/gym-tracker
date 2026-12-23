// Saving a workout's exercises over a split day: what the split day becomes, and what that adds and removes.
import { byPosition } from './positions.ts'
import { DEFAULT_SPLIT_TARGETS } from './splitTargets.ts'
import type { SplitDayItem, SplitDayReplacement, WorkoutPlanItem } from './types.ts'

/**
 * The split day with exactly the workout's exercises, in the workout's order (`workoutItems` come ordered).
 * An exercise already on the split day keeps its row and its current targets; a new one gets the targets it
 * has in the workout, else the defaults. An exercise listed twice is matched one row at a time.
 */
export function planSplitDayReplacement(
  current: readonly SplitDayItem[],
  workoutItems: readonly WorkoutPlanItem[],
): SplitDayReplacement {
  const ordered = [...current].sort(byPosition)
  const unmatched = [...ordered]
  const addedExerciseIds: string[] = []
  const items = workoutItems.map((item, position) => {
    const index = unmatched.findIndex((candidate) => candidate.exerciseId === item.exerciseId)
    const kept = index < 0 ? undefined : unmatched.splice(index, 1)[0]
    if (!kept) addedExerciseIds.push(item.exerciseId)
    return {
      id: kept?.id ?? null,
      exerciseId: item.exerciseId,
      position,
      targetSets: kept?.targetSets ?? item.targetSets ?? DEFAULT_SPLIT_TARGETS.targetSets,
      targetReps: kept?.targetReps ?? item.targetReps ?? DEFAULT_SPLIT_TARGETS.targetReps,
    }
  })
  return {
    items,
    addedExerciseIds,
    removedIds: unmatched.map((item) => item.id),
    changed: ordered.length !== items.length || items.some((item, index) => item.exerciseId !== ordered[index]?.exerciseId),
  }
}

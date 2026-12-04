// The domain layer's single public entry point. UI and data layer import only from here.
// Pure TypeScript: no React, no Supabase, no data layer, and no clock (callers pass `now`).

export type { HeaviestEver, HistorySet, LastTime, WorkoutRef } from './types.ts'
export { heaviestEver, lastTime } from './history.ts'
export type { PrType, SetPrs } from './types.ts'
export { setPrs } from './prs.ts'
export type { PrEntry, PrList } from './types.ts'
export { prList } from './prList.ts'
export type { ProgressPoint, TopSet } from './types.ts'
export { progressSeries, topSet } from './progress.ts'
export type { FinishedWorkoutRef, SplitDayRef } from './types.ts'
export { nextSplitDay } from './rotation.ts'
export type { TimerPhase, TimerState, TimerTotals } from './types.ts'
export { currentPhaseElapsed, finishTimer, runningTotals, startTimer, toggleTimer } from './timer.ts'
export type {
  SetInput,
  SetInputFailure,
  SetInputFailureReason,
  SetInputField,
  SetInputValidation,
  SetPrefill,
  SetPrefillSource,
  WeightStepDirection,
} from './types.ts'
export { prefillSet, stepWeight, validateSetInput } from './setInput.ts'

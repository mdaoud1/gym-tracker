// The domain layer's single public entry point. UI and data layer import only from here.
// Pure TypeScript: no React, no Supabase, no data layer, and no clock (callers pass `now`).

export type { HeaviestEver, HistorySet, LastTime, WorkoutRef } from './types.ts'
export { heaviestEver, lastTime } from './history.ts'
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

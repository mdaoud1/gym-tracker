// The domain layer's single public entry point. UI and data layer import only from here.
// Pure TypeScript: no React, no Supabase, no data layer, and no clock (callers pass `now`).

export type { HistorySet, LastTime, SetSummary, ViewedWorkout, WorkoutRef } from './types.ts'
export { heaviestEver, historyWithViewedWorkout, lastTime } from './history.ts'
export type { PrType, SetPrs } from './types.ts'
export { setPrs } from './prs.ts'
export type { PrList } from './types.ts'
export { prList } from './prList.ts'
export type { ProgressPoint } from './types.ts'
export { progressSeries, topSet } from './progress.ts'
export type { ActiveSplitRef, FinishedWorkoutRef, SplitDayRef, TodayPlan } from './types.ts'
export { nextSplitDay, todayPlan } from './rotation.ts'
export type { TimerPhase, TimerState, TimerTotals } from './types.ts'
export { currentPhaseElapsed, finishTimer, formatDuration, runningTotals, startTimer, toggleTimer } from './timer.ts'
export type {
  LoggedSetInput,
  SetInput,
  SetInputFailure,
  SetInputFailureReason,
  SetInputField,
  SetInputValidation,
  SetPrefill,
  SetPrefillSource,
  WeightStepDirection,
} from './types.ts'
export { MAX_WEIGHT_LB, MIN_WEIGHT_LB, prefillSet, stepWeight, validateSetInput } from './setInput.ts'
export type {
  BodyWeightInput,
  BodyWeightInputFailure,
  BodyWeightInputFailureReason,
  BodyWeightInputField,
  BodyWeightInputValidation,
} from './types.ts'
export { validateBodyWeightInput } from './bodyWeightInput.ts'
export type { BodyWeightPoint } from './types.ts'
export {
  bodyWeightOn,
  bodyWeightSeries,
  bodyWeightsNewestFirst,
  latestBodyWeight,
  withBodyWeightSaved,
} from './bodyWeightSeries.ts'
export type { WeightHint } from './weightHint.ts'
export { weightHint } from './weightHint.ts'
export { newSetCompletedAt, newSetNumber, nextSetNumber, renumberSets, withSetInserted } from './setNumbers.ts'
export { isInProgress } from './workoutStatus.ts'
export type { Equipment, Muscle } from './exerciseVocabulary.ts'
export { EQUIPMENT, MUSCLES } from './exerciseVocabulary.ts'
export type { SearchableExercise } from './types.ts'
export { searchExercises } from './exerciseSearch.ts'
export type {
  CustomExerciseFailure,
  CustomExerciseFailureReason,
  CustomExerciseField,
  CustomExerciseInput,
  CustomExerciseValidation,
} from './types.ts'
export { validateCustomExerciseInput } from './customExercise.ts'
export type {
  SplitTargetFailure,
  SplitTargetFailureReason,
  SplitTargetField,
  SplitTargets,
  SplitTargetValidation,
  TargetStepDirection,
} from './types.ts'
export { DEFAULT_SPLIT_TARGETS, stepTarget, validateSplitTargets } from './splitTargets.ts'
export type { SplitDayItem, SplitDayReplacement, WorkoutPlanItem } from './types.ts'
export { planSplitDayReplacement } from './splitDayReplacement.ts'
export { duplicateName, validName } from './names.ts'
export { byName, byPosition, isExactReorder, moveItem, nextPosition } from './positions.ts'
export type {
  BodyWeightRow,
  ExerciseRow,
  ExportRows,
  ExportTableName,
  ExportTables,
  ExportUser,
  ImportTableRow,
  ProfileRow,
  SetRow,
  SplitDayExerciseRow,
  SplitDayRow,
  SplitRow,
  UserDataExport,
  WorkoutExerciseRow,
  WorkoutRow,
} from './userDataExport.ts'
export { buildUserDataExport, exportFileName } from './userDataExport.ts'
export type { NewPasswordFailure } from './newPassword.ts'
export { MIN_PASSWORD_LENGTH, validateNewPassword } from './newPassword.ts'
export type { AuthLink, AuthLinkKind } from './authLink.ts'
export { parseAuthLink } from './authLink.ts'
export type {
  BadImportRow,
  CheckedImport,
  ImportFileFailure,
  ImportMatch,
  ImportName,
  ImportLibraryExercise,
  ImportNameMatch,
  ImportPlan,
  ImportResolution,
  ImportResolutions,
  ImportRow,
  ImportRowProblem,
  ImportSummary,
  ImportUnit,
  ImportWarning,
  PlannedExercise,
  PlannedSet,
  PlannedWorkout,
  PlanWorkoutImportResult,
  ReadWorkoutImportOptions,
  ReadWorkoutImportResult,
} from './workoutImport.ts'
export { MAX_IMPORT_SETS, matchImportNames, planWorkoutImport, readWorkoutImport, resolveImportNames } from './workoutImport.ts'

// The data layer's public surface for the UI. The UI imports from here, never from Supabase.
import { createSupabaseClient } from './supabase/client.ts'
import { createSupabaseAuthRepository } from './supabase/supabaseAuthRepository.ts'
import { createSupabaseBodyWeightRepository } from './supabase/supabaseBodyWeightRepository.ts'
import { createSupabaseExerciseRepository } from './supabase/supabaseExerciseRepository.ts'
import { createSupabaseExportRepository } from './supabase/supabaseExportRepository.ts'
import { createSupabaseImportRepository } from './supabase/supabaseImportRepository.ts'
import { createSupabaseSplitRepository } from './supabase/supabaseSplitRepository.ts'
import { createSupabaseWorkoutRepository } from './supabase/supabaseWorkoutRepository.ts'

export { DEMO_EMAIL, DEMO_PASSWORD, isDemoLink } from './demoAccount.ts'
export type {
  AuthRepository,
  AuthSession,
  SendPasswordResetError,
  SendPasswordResetResult,
  SessionLookupResult,
  SignInError,
  SignInResult,
  SignOutError,
  SignOutResult,
  SetPasswordError,
  SetPasswordResult,
  VerifyEmailLinkError,
  VerifyEmailLinkResult,
} from './authRepository.ts'
export type {
  BodyWeight,
  BodyWeightRepository,
  DeleteBodyWeightError,
  DeleteBodyWeightResult,
  SaveBodyWeightError,
  SaveBodyWeightResult,
} from './bodyWeightRepository.ts'
export type { Exercise, ExerciseRepository, ExerciseWriteError, ExerciseWriteResult } from './exerciseRepository.ts'
export type { ExportFetchError, ExportRepository, ExportRowsResult } from './exportRepository.ts'
export type {
  ImportRecord,
  ImportRepository,
  ImportWorkoutsError,
  ImportWorkoutsResult,
  UndoImportError,
  UndoImportResult,
} from './importRepository.ts'
export type {
  Split,
  SplitDay,
  SplitDayExercise,
  SplitDayExerciseResult,
  SplitDayExercisesResult,
  SplitDayResult,
  SplitRepository,
  SplitResult,
  SplitWriteError,
  SplitWriteResult,
} from './splitRepository.ts'
export type {
  FinishedWorkoutSummary,
  NewWorkoutSet,
  StartWorkoutResult,
  Workout,
  WorkoutExercise,
  WorkoutRepository,
  WorkoutSet,
  WorkoutWriteError,
  WorkoutWriteResult,
} from './workoutRepository.ts'

export type {
  EditSetResult,
  FinishResult,
  LogSetResult,
  Scheduler,
  WorkoutSession,
  WorkoutSessionDeps,
  WorkoutSessions,
  WorkoutSessionState,
  WriteTarget,
} from './workoutSession.ts'
export { createWorkoutSession, createWorkoutSessions, isNotSaved } from './workoutSession.ts'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
if (typeof url !== 'string' || !url || typeof anonKey !== 'string' || !anonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local')
}

const client = createSupabaseClient(url, anonKey)

// Unused while the dashboard's Reset Password template links to {{ .SiteURL }} (supabase/templates/recovery.html).
// Only Supabase's default template uses redirectTo, so a reset dashboard template still opens this deployment.
export const authRepository = createSupabaseAuthRepository(client, { passwordResetRedirectTo: window.location.origin })
export const bodyWeightRepository = createSupabaseBodyWeightRepository(client)
export const exerciseRepository = createSupabaseExerciseRepository(client)
export const exportRepository = createSupabaseExportRepository(client)
export const importRepository = createSupabaseImportRepository(client)
export const splitRepository = createSupabaseSplitRepository(client)
export const workoutRepository = createSupabaseWorkoutRepository(client)

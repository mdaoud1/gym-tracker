// Creates or resets the public demo account and fills it with ~9 weeks of push/pull/legs history,
// so every screen (Today, Last time, PR badges, progress and body-weight charts) has data to show.
// Owner-run only: it writes to the hosted project with the service-role key.
//
//   node scripts/seed-demo/seed.ts
//
// Needs the built-in exercise library seeded, and VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and
// SUPABASE_SERVICE_ROLE_KEY in .env.local. Rerun it any time to reset the account: it restores the
// password and replaces all of the demo user's data. It never touches any other user.
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../src/data/supabase/database.types.ts'
import { builtInExerciseId } from '../seed-exercises/mapping.ts'

export const DEMO_EMAIL = 'demo@example.com'
export const DEMO_PASSWORD = 'gym-demo-2026'

const WEEKS = 9
const DAY_MS = 86_400_000

type Lift = {
  datasetId: string
  start: number // working weight (lb) in the first session
  end: number // working weight (lb) in the last session
  reps: number
  sets: number
  warmups: number[] // fractions of the working weight
  topSingle?: boolean // add a heavy single every few sessions (1RM history)
}

const DAYS: { name: string; lifts: Lift[] }[] = [
  {
    name: 'Push',
    lifts: [
      { datasetId: 'Barbell_Bench_Press_-_Medium_Grip', start: 155, end: 185, reps: 5, sets: 3, warmups: [0.3, 0.6], topSingle: true },
      { datasetId: 'Standing_Military_Press', start: 85, end: 105, reps: 6, sets: 3, warmups: [0.5] },
      { datasetId: 'Incline_Dumbbell_Press', start: 45, end: 60, reps: 10, sets: 3, warmups: [] },
      { datasetId: 'Side_Lateral_Raise', start: 15, end: 20, reps: 12, sets: 3, warmups: [] },
      { datasetId: 'Triceps_Pushdown', start: 45, end: 60, reps: 12, sets: 3, warmups: [] },
    ],
  },
  {
    name: 'Pull',
    lifts: [
      { datasetId: 'Barbell_Deadlift', start: 225, end: 285, reps: 5, sets: 2, warmups: [0.4, 0.6, 0.8], topSingle: true },
      { datasetId: 'Bent_Over_Barbell_Row', start: 125, end: 150, reps: 8, sets: 3, warmups: [0.5] },
      { datasetId: 'Wide-Grip_Lat_Pulldown', start: 110, end: 135, reps: 10, sets: 3, warmups: [] },
      { datasetId: 'Barbell_Curl', start: 55, end: 70, reps: 10, sets: 3, warmups: [] },
      { datasetId: 'Face_Pull', start: 35, end: 50, reps: 15, sets: 3, warmups: [] },
    ],
  },
  {
    name: 'Legs',
    lifts: [
      { datasetId: 'Barbell_Squat', start: 185, end: 235, reps: 5, sets: 3, warmups: [0.25, 0.5, 0.75], topSingle: true },
      { datasetId: 'Romanian_Deadlift', start: 135, end: 175, reps: 8, sets: 3, warmups: [0.5] },
      { datasetId: 'Leg_Press', start: 270, end: 360, reps: 10, sets: 3, warmups: [0.5] },
      { datasetId: 'Lying_Leg_Curls', start: 70, end: 90, reps: 12, sets: 3, warmups: [] },
      { datasetId: 'Standing_Calf_Raises', start: 135, end: 175, reps: 12, sets: 3, warmups: [] },
    ],
  },
]

const NOTES = ['Felt strong today', 'Short on sleep, kept it moving', 'Gym was packed, swapped order a bit', 'New belt, much better on squats']

// No @types/node in this project: just the bits of `process` the script uses.
type NodeProcess = { loadEnvFile(path: string): void; env: Record<string, string | undefined>; exitCode?: number }
const nodeProcess = (globalThis as unknown as { process: NodeProcess }).process

function requireEnv(name: string): string {
  const value = nodeProcess.env[name]
  if (!value) throw new Error(`Missing ${name} in .env.local`)
  return value
}

// Deterministic randomness so every reset produces the same history.
function rng(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}
const random = rng(42)
const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)]!
const roundTo5 = (lb: number) => Math.max(0, Math.round(lb / 5) * 5)
const rpe = (min: number, max: number) => Math.round((min + random() * (max - min)) * 2) / 2

type WorkoutRow = Database['public']['Tables']['workouts']['Insert']
type WorkoutExerciseRow = Database['public']['Tables']['workout_exercises']['Insert']
type SetRow = Database['public']['Tables']['sets']['Insert']
type BodyWeightRow = Database['public']['Tables']['body_weights']['Insert']

async function main() {
  nodeProcess.loadEnvFile('.env.local')
  const url = requireEnv('VITE_SUPABASE_URL')
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  // The service role only manages the auth user; all data is written signed in as the demo user,
  // through RLS, exactly like the app.
  const admin = createClient<Database>(url, requireEnv('SUPABASE_SERVICE_ROLE_KEY'), options)
  const db = createClient<Database>(url, requireEnv('VITE_SUPABASE_ANON_KEY'), options)
  const check = <R extends { error: unknown }>(result: R, what: string): R => {
    if (result.error) throw new Error(`${what}: ${JSON.stringify(result.error)}`)
    return result
  }

  // 2. Find or create the demo user, and restore its password.
  const users = check(await admin.auth.admin.listUsers({ perPage: 1000 }), 'list users').data.users
  let userId = users.find((u) => u.email === DEMO_EMAIL)?.id
  if (userId) {
    check(await admin.auth.admin.updateUserById(userId, { password: DEMO_PASSWORD }), 'reset demo password')
  } else {
    const created = check(
      await admin.auth.admin.createUser({ email: DEMO_EMAIL, password: DEMO_PASSWORD, email_confirm: true }),
      'create demo user',
    )
    userId = created.data.user!.id
  }

  check(await db.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD }), 'sign in as demo')

  // 1. Every exercise must exist in the seeded library.
  const exerciseIds = new Map(DAYS.flatMap((d) => d.lifts).map((l) => [l.datasetId, builtInExerciseId(l.datasetId)]))
  const found = check(await db.from('exercises').select('id').in('id', [...exerciseIds.values()]), 'look up exercises').data ?? []
  const foundIds = new Set(found.map((r) => r.id))
  const missing = [...exerciseIds].filter(([, id]) => !foundIds.has(id)).map(([name]) => name)
  if (missing.length > 0) throw new Error(`Exercises not in the library: ${missing.join(', ')}`)

  // 3. Wipe the demo user's data (children first, so restrict/no-action foreign keys never block).
  check(await db.from('workouts').delete().eq('user_id', userId), 'delete workouts')
  check(await db.from('splits').delete().eq('user_id', userId), 'delete splits')
  check(await db.from('body_weights').delete().eq('user_id', userId), 'delete body weights')
  check(await db.from('exercises').delete().eq('owner_id', userId), 'delete custom exercises')

  // 4. The active PPL split.
  const splitId = crypto.randomUUID()
  check(await db.from('splits').insert({ id: splitId, user_id: userId, name: 'Push Pull Legs', is_active: true }), 'insert split')
  const dayIds = DAYS.map(() => crypto.randomUUID())
  check(
    await db.from('split_days').insert(DAYS.map((d, i) => ({ id: dayIds[i]!, split_id: splitId, name: d.name, position: i }))),
    'insert split days',
  )
  check(
    await db.from('split_day_exercises').insert(
      DAYS.flatMap((d, i) =>
        d.lifts.map((l, position) => ({
          split_day_id: dayIds[i]!,
          exercise_id: exerciseIds.get(l.datasetId)!,
          position,
          target_sets: l.sets,
          target_reps: l.reps,
        })),
      ),
    ),
    'insert split day exercises',
  )

  // 5. Workouts: four sessions a week, rotating Push → Pull → Legs, finishing yesterday.
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const sessionDates: Date[] = []
  for (let day = WEEKS * 7; day >= 1; day--) {
    const date = new Date(today.getTime() - day * DAY_MS)
    if ([1, 2, 4, 6].includes(date.getUTCDay())) sessionDates.push(date)
  }
  const totalPerDay = DAYS.map((_, i) => sessionDates.filter((_, n) => n % DAYS.length === i).length)

  const workouts: WorkoutRow[] = []
  const workoutExercises: WorkoutExerciseRow[] = []
  const sets: SetRow[] = []
  sessionDates.forEach((date, n) => {
    const dayIndex = n % DAYS.length
    const day = DAYS[dayIndex]!
    const session = Math.floor(n / DAYS.length)
    const progress = totalPerDay[dayIndex]! > 1 ? session / (totalPerDay[dayIndex]! - 1) : 1
    const startedAt = new Date(date.getTime() + (22 + Math.floor(random() * 2)) * 3_600_000) // ~6 pm US Eastern
    let clock = startedAt.getTime() + 4 * 60_000
    const workoutId = crypto.randomUUID()

    day.lifts.forEach((lift, position) => {
      const workoutExerciseId = crypto.randomUUID()
      workoutExercises.push({ id: workoutExerciseId, workout_id: workoutId, exercise_id: exerciseIds.get(lift.datasetId)!, position, target_sets: lift.sets, target_reps: lift.reps })
      // Linear progress with the odd stall week.
      const working = roundTo5(lift.start + (lift.end - lift.start) * progress - (random() < 0.15 ? 5 : 0))
      let setNumber = 0
      const add = (weight: number, reps: number, isWarmup: boolean, setRpe: number | null) => {
        clock += (isWarmup ? 90 : 150 + Math.floor(random() * 90)) * 1000
        sets.push({ workout_exercise_id: workoutExerciseId, set_number: ++setNumber, weight_lb: weight, reps, rpe: setRpe, is_warmup: isWarmup, completed_at: new Date(clock).toISOString() })
      }
      for (const fraction of lift.warmups) add(roundTo5(working * fraction), fraction < 0.5 ? 10 : 5, true, null)
      for (let s = 0; s < lift.sets; s++) {
        const reps = Math.max(1, lift.reps - (s === lift.sets - 1 && random() < 0.35 ? 1 : 0) + (s === 0 && random() < 0.2 ? 1 : 0))
        add(working, reps, false, rpe(7, 9) + (s === lift.sets - 1 ? 0.5 : 0))
      }
      if (lift.topSingle && session % 3 === 2) add(roundTo5(working * 1.15 + 5), 1, false, rpe(9, 10))
      clock += 60_000
    })

    const endedAt = new Date(clock + 5 * 60_000)
    const duration = Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
    const active = Math.round(duration * (0.3 + random() * 0.1))
    workouts.push({
      id: workoutId,
      user_id: userId,
      split_day_id: dayIds[dayIndex]!,
      started_at: startedAt.toISOString(),
      ended_at: endedAt.toISOString(),
      timer_phase: 'rest',
      phase_started_at: endedAt.toISOString(),
      active_seconds: active,
      rest_seconds: duration - active,
      notes: random() < 0.15 ? pick(NOTES) : null,
    })
  })
  check(await db.from('workouts').insert(workouts), 'insert workouts')
  check(await db.from('workout_exercises').insert(workoutExercises), 'insert workout exercises')
  for (let i = 0; i < sets.length; i += 500) check(await db.from('sets').insert(sets.slice(i, i + 500)), 'insert sets')

  // 6. Body weight: a slow cut from ~186 lb, logged most mornings.
  const bodyWeights: BodyWeightRow[] = []
  for (let day = WEEKS * 7; day >= 0; day--) {
    if (random() < 0.35) continue
    const date = new Date(today.getTime() - day * DAY_MS)
    const trend = 186 - (6 * (WEEKS * 7 - day)) / (WEEKS * 7)
    bodyWeights.push({ user_id: userId, measured_on: date.toISOString().slice(0, 10), weight_lb: Math.round((trend + (random() - 0.5) * 2.4) * 10) / 10 })
  }
  check(await db.from('body_weights').insert(bodyWeights), 'insert body weights')

  console.log(`Demo account ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`)
  console.log(`${workouts.length} workouts, ${sets.length} sets, ${bodyWeights.length} body weights`)
}

main().catch((error: unknown) => {
  console.error(error)
  nodeProcess.exitCode = 1
})

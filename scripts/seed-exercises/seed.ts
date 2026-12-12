// Seeds the built-in exercise library from free-exercise-db into the hosted Supabase project.
// Owner-run only: it writes to the hosted project with the service-role key.
//
//   node scripts/seed-exercises/seed.ts
//
// Needs Node 23.6+ (built-in type stripping), the migration that creates the `exercise-images`
// bucket pushed, and VITE_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local.
// Safe to rerun: rows upsert by their deterministic id and images overwrite.
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../src/data/supabase/database.types.ts'
import {
  builtInExerciseId,
  COMPOUND_LIFTS,
  NAME_OVERRIDES,
  toBuiltInExercise,
  type BuiltInExercisePlan,
  type DatasetExercise,
} from './mapping.ts'

// Pinned commit of https://github.com/yuhonas/free-exercise-db, so reruns are reproducible.
const DATASET_COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5'
const DATASET_BASE = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${DATASET_COMMIT}`
const BUCKET = 'exercise-images'
const UPLOAD_CONCURRENCY = 8
const UPSERT_BATCH_SIZE = 200

// Printed after seeding for the owner to spot-check; the compound list is COMPOUND_LIFTS.
const MAIN_LIFTS: Record<string, string> = {
  squat: 'Barbell_Squat',
  'front squat': 'Front_Barbell_Squat',
  bench: 'Barbell_Bench_Press_-_Medium_Grip',
  'incline bench': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
  deadlift: 'Barbell_Deadlift',
  'Romanian deadlift': 'Romanian_Deadlift',
  'overhead press': 'Standing_Military_Press',
  'barbell row': 'Bent_Over_Barbell_Row',
  'pull-up': 'Pullups',
  'chin-up': 'Chin-Up',
  dip: 'Parallel_Bar_Dip',
  'hip thrust': 'Barbell_Hip_Thrust',
  lunge: 'Barbell_Lunge',
}

// No @types/node in this project: just the bits of `process` the script uses.
type NodeProcess = {
  loadEnvFile(path: string): void
  env: Record<string, string | undefined>
  exitCode?: number
}
const nodeProcess = (globalThis as unknown as { process: NodeProcess }).process

function requireEnv(name: string): string {
  const value = nodeProcess.env[name]
  if (!value) throw new Error(`Missing ${name} in .env.local`)
  return value
}

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`GET ${url} failed: ${response.status}`)
  return response
}

async function mapConcurrent<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

async function main() {
  nodeProcess.loadEnvFile(decodeURIComponent(new URL('../../.env.local', import.meta.url).pathname))
  const supabase = createClient<Database>(requireEnv('VITE_SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const dataset = (await (await fetchOk(`${DATASET_BASE}/dist/exercises.json`)).json()) as DatasetExercise[]
  const plans = dataset
    .map((record) => toBuiltInExercise(record, COMPOUND_LIFTS, NAME_OVERRIDES))
    .filter((plan): plan is BuiltInExercisePlan => plan !== null)
  console.log(`Dataset: ${dataset.length} records, ${plans.length} to seed (stretching and cardio skipped).`)

  // Copy images first; an exercise whose image fails is left out of this run so a good image_url is never lost.
  const failures: string[] = []
  const rows = await mapConcurrent(plans, UPLOAD_CONCURRENCY, async ({ row, image }) => {
    if (!image) return { ...row, image_url: null }
    try {
      const bytes = await (await fetchOk(`${DATASET_BASE}/exercises/${image.sourcePath}`)).arrayBuffer()
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(image.storagePath, bytes, { upsert: true, contentType: 'image/jpeg' })
      if (error) throw new Error(error.message)
      return { ...row, image_url: supabase.storage.from(BUCKET).getPublicUrl(image.storagePath).data.publicUrl }
    } catch (error) {
      failures.push(`${row.name}: ${error instanceof Error ? error.message : String(error)}`)
      return null
    }
  })
  const ready = rows.filter((row) => row !== null)

  for (let start = 0; start < ready.length; start += UPSERT_BATCH_SIZE) {
    const batch = ready.slice(start, start + UPSERT_BATCH_SIZE)
    const { error } = await supabase.from('exercises').upsert(batch, { onConflict: 'id' })
    if (error) throw new Error(`Upserting exercises failed: ${error.message}`)
  }
  console.log(`Upserted ${ready.length} built-in exercises.`)

  const { count, error: countError } = await supabase
    .from('exercises')
    .select('id', { count: 'exact', head: true })
    .is('owner_id', null)
  if (countError) throw new Error(`Counting built-ins failed: ${countError.message}`)
  console.log(`Built-ins in the database: ${count}`)

  const mainLiftIds = Object.values(MAIN_LIFTS).map(builtInExerciseId)
  const { data: lifts, error: liftsError } = await supabase
    .from('exercises')
    .select('id, name, is_compound')
    .in('id', mainLiftIds)
  if (liftsError) throw new Error(`Reading main lifts failed: ${liftsError.message}`)
  console.log('\nMain lifts (spot-check the compound flag):')
  for (const [label, datasetId] of Object.entries(MAIN_LIFTS)) {
    const lift = lifts.find((row) => row.id === builtInExerciseId(datasetId))
    const flag = lift ? (lift.is_compound ? 'compound' : 'ISOLATION') : 'MISSING'
    console.log(`  ${label.padEnd(18)} ${flag.padEnd(10)} ${lift?.name ?? datasetId}`)
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} exercise(s) not seeded because their image failed; rerun to retry:`)
    for (const failure of failures) console.error(`  ${failure}`)
    nodeProcess.exitCode = 1
  }
}

await main()

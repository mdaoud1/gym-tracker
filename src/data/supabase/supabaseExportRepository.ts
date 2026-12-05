import type { ExportFetchError, ExportRepository } from '../exportRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import type { Database } from './database.types.ts'

type TableName = keyof Database['public']['Tables']
type Row<T extends TableName> = Database['public']['Tables'][T]['Row']

// Supabase's API returns at most 1000 rows per request by default.
const DEFAULT_PAGE_SIZE = 1000

class FetchFailed extends Error {
  readonly reason: ExportFetchError
  constructor(reason: ExportFetchError) {
    super(reason)
    this.reason = reason
  }
}

// postgrest-js reports a failed fetch (no connection, server unreachable) with an empty code.
function reasonFor(error: { code: string }): ExportFetchError {
  return error.code === '' ? 'network' : 'unknown'
}

/** `pageSize` exists so the contract test can prove paging with a small table. */
export function createSupabaseExportRepository(
  client: GymSupabaseClient,
  options: { pageSize?: number } = {},
): ExportRepository {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE

  /**
   * Every row of a table RLS lets the user see. Pages by id (each page starts after the last id
   * seen, not at an offset), so a row written mid-export can't shift a page and drop or repeat a row.
   */
  async function selectAll<T extends TableName>(table: T): Promise<Row<T>[]> {
    const rows: Row<T>[] = []
    let afterId: string | null = null
    for (;;) {
      let query = client.from(table).select('*')
      if (afterId !== null) query = query.gt('id', afterId)
      const { data, error } = await query.order('id', { ascending: true }).limit(pageSize)
      if (error) throw new FetchFailed(reasonFor(error))
      // `select('*')` returns the table's Row; supabase-js can't resolve that for a generic table name.
      const page = data as unknown as Row<T>[]
      rows.push(...page)
      const last = page[page.length - 1]
      if (page.length < pageSize || !last) return rows
      afterId = last.id
    }
  }

  return {
    async fetchAll() {
      try {
        const { data, error } = await client.auth.getSession()
        if (error) throw new FetchFailed('unknown')
        const user = data.session?.user
        if (!user) throw new FetchFailed('unknown')

        const [profiles, exercises, splits, splitDays, splitDayExercises, workouts, workoutExercises, sets, bodyWeights] =
          await Promise.all([
            selectAll('profiles'),
            selectAll('exercises'),
            selectAll('splits'),
            selectAll('split_days'),
            selectAll('split_day_exercises'),
            selectAll('workouts'),
            selectAll('workout_exercises'),
            selectAll('sets'),
            selectAll('body_weights'),
          ])
        return {
          ok: true,
          rows: {
            user: { id: user.id, email: user.email ?? '' },
            profiles,
            exercises,
            splits,
            split_days: splitDays,
            split_day_exercises: splitDayExercises,
            workouts,
            workout_exercises: workoutExercises,
            // numeric columns: make sure they're JSON numbers, whatever the driver returns.
            sets: sets.map((set) => ({ ...set, weight_lb: Number(set.weight_lb), rpe: set.rpe === null ? null : Number(set.rpe) })),
            body_weights: bodyWeights.map((entry) => ({ ...entry, weight_lb: Number(entry.weight_lb) })),
          },
        }
      } catch (error) {
        if (error instanceof FetchFailed) return { ok: false, error: error.reason }
        // A thrown fetch (rather than a returned error) also means the server wasn't reached.
        return { ok: false, error: error instanceof TypeError ? 'network' : 'unknown' }
      }
    },
  }
}

import type { BodyWeight, BodyWeightRepository } from '../bodyWeightRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import type { Tables } from './database.types.ts'
import { INVALID_UUID_CODE, notFoundOrUnknown, signedInUserId } from './repositoryHelpers.ts'

const NOT_FOUND_CODES = new Set([INVALID_UUID_CODE])

// Postgres errors that mean the weight itself is bad:
// check_violation (weight_lb must be > 0) and numeric_value_out_of_range (beyond numeric(6, 2)).
const INVALID_WEIGHT_CODES = new Set(['23514', '22003'])

// numeric(6, 2) holds at most 9999.99.
function isValidWeightLb(weightLb: number): boolean {
  return Number.isFinite(weightLb) && weightLb > 0 && weightLb < 10000
}

function toBodyWeight(row: Pick<Tables<'body_weights'>, 'id' | 'measured_on' | 'weight_lb'>): BodyWeight {
  return { id: row.id, measuredOn: row.measured_on, weightLb: Number(row.weight_lb) }
}

export function createSupabaseBodyWeightRepository(client: GymSupabaseClient): BodyWeightRepository {
  return {
    async save(measuredOn, weightLb) {
      if (!isValidWeightLb(weightLb)) return { ok: false, error: 'invalid-weight' }
      const userId = await signedInUserId(client)
      if (!userId) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client
        .from('body_weights')
        .upsert(
          { user_id: userId, measured_on: measuredOn, weight_lb: weightLb },
          { onConflict: 'user_id,measured_on' },
        )
        .select('id, measured_on, weight_lb')
        .single()
      if (error) return { ok: false, error: INVALID_WEIGHT_CODES.has(error.code) ? 'invalid-weight' : 'unknown' }
      return { ok: true, entry: toBodyWeight(data) }
    },

    async list() {
      const { data, error } = await client
        .from('body_weights')
        .select('id, measured_on, weight_lb')
        .order('measured_on', { ascending: true })
      if (error) throw new Error(`Could not load body weights: ${error.message}`)
      return data.map(toBodyWeight)
    },

    async delete(id) {
      if (!(await signedInUserId(client))) return { ok: false, error: 'not-signed-in' }
      // RLS hides other users' rows, so a delete of one is a no-op, the same as an entry that's already gone.
      const { error } = await client.from('body_weights').delete().eq('id', id)
      if (error) return { ok: false, error: notFoundOrUnknown(error, NOT_FOUND_CODES) }
      return { ok: true }
    },
  }
}

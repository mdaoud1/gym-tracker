import type { BodyWeight, BodyWeightRepository } from '../bodyWeightRepository.ts'
import type { GymSupabaseClient } from './client.ts'
import type { Tables } from './database.types.ts'

// Postgres check_violation: here, weight_lb must be > 0.
const CHECK_VIOLATION = '23514'

function toBodyWeight(row: Pick<Tables<'body_weights'>, 'id' | 'measured_on' | 'weight_lb'>): BodyWeight {
  return { id: row.id, measuredOn: row.measured_on, weightLb: Number(row.weight_lb) }
}

export function createSupabaseBodyWeightRepository(client: GymSupabaseClient): BodyWeightRepository {
  return {
    async save(measuredOn, weightLb) {
      const { data: session } = await client.auth.getSession()
      if (!session.session) return { ok: false, error: 'not-signed-in' }

      const { data, error } = await client
        .from('body_weights')
        .upsert(
          { user_id: session.session.user.id, measured_on: measuredOn, weight_lb: weightLb },
          { onConflict: 'user_id,measured_on' },
        )
        .select('id, measured_on, weight_lb')
        .single()
      if (error) return { ok: false, error: error.code === CHECK_VIOLATION ? 'invalid-weight' : 'unknown' }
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
  }
}

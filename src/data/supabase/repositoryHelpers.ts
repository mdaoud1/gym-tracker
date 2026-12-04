// Helpers shared by the Supabase repositories.
import type { GymSupabaseClient } from './client.ts'

/** The signed-in user's id, or null when signed out. */
export async function signedInUserId(client: GymSupabaseClient): Promise<string | null> {
  const { data } = await client.auth.getSession()
  return data.session?.user.id ?? null
}

// invalid_text_representation: an id that isn't a UUID at all names no row.
export const INVALID_UUID_CODE = '22P02'

/** A failed write's error: `not-found` when its Postgres code is one of `notFoundCodes`, otherwise `unknown`. */
export function notFoundOrUnknown(error: { code: string }, notFoundCodes: ReadonlySet<string>): 'not-found' | 'unknown' {
  return notFoundCodes.has(error.code) ? 'not-found' : 'unknown'
}

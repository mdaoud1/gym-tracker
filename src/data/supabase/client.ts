import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types.ts'

export type GymSupabaseClient = SupabaseClient<Database>

export function createSupabaseClient(
  url: string,
  anonKey: string,
  options: { persistSession?: boolean } = {},
): GymSupabaseClient {
  const persistSession = options.persistSession ?? true
  return createClient<Database>(url, anonKey, {
    // Default storage is localStorage, so the session survives app restarts.
    auth: { persistSession, autoRefreshToken: persistSession },
  })
}

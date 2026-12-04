// Helpers for the database contract tests (*.contract.test.ts). Test-only.
import { createSupabaseClient, type GymSupabaseClient } from './client.ts'
import { createSupabaseAuthRepository } from './supabaseAuthRepository.ts'
import type { AuthRepository, AuthSession } from '../authRepository.ts'

export type TestUser = 'A' | 'B'

function requireEnv(name: string): string {
  const value: unknown = import.meta.env[name]
  if (typeof value !== 'string' || value === '') {
    throw new Error(`Missing ${name} in .env.local (needed by the contract tests)`)
  }
  return value
}

export function testCredentials(user: TestUser): { email: string; password: string } {
  return {
    email: requireEnv(`TEST_USER_${user}_EMAIL`),
    password: requireEnv(`TEST_USER_${user}_PASSWORD`),
  }
}

/** A fresh client with an in-memory session, so tests never share sign-ins. */
export function newTestClient(): GymSupabaseClient {
  return createSupabaseClient(requireEnv('VITE_SUPABASE_URL'), requireEnv('VITE_SUPABASE_ANON_KEY'), {
    persistSession: false,
  })
}

export type SignedInTestUser = {
  client: GymSupabaseClient
  auth: AuthRepository
  session: AuthSession
}

export async function signInAs(user: TestUser): Promise<SignedInTestUser> {
  const client = newTestClient()
  const auth = createSupabaseAuthRepository(client)
  const { email, password } = testCredentials(user)
  const result = await auth.signIn(email, password)
  if (!result.ok) throw new Error(`Test user ${user} could not sign in: ${result.error}`)
  return { client, auth, session: result.session }
}

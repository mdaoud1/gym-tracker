import type { AuthLinkKind } from '../domain/index.ts'

/** Shown when a request couldn't reach the server. */
export const NETWORK_ERROR_MESSAGE = "Couldn't reach the server. Check your connection and try again."

/** Shown when an invite or reset link has expired or was already used, and what to do next. */
export const expiredLinkMessages: Record<AuthLinkKind, string> = {
  invite: 'This invite link has expired or was already used. Ask the person who invited you to send a new invite.',
  recovery: 'This reset link has expired or was already used. Ask for a new reset email.',
}

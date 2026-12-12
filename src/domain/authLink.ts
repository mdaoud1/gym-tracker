/** Which email link opened the app: an invite from the owner, or a password reset the user asked for. */
export type AuthLinkKind = 'invite' | 'recovery'

/** An email link's one-time token, read from the URL the app opened with. */
export type AuthLink = { kind: AuthLinkKind; tokenHash: string }

/**
 * Reads an invite or reset link from a URL query (`?token_hash=…&type=invite|recovery`).
 * Returns null when there is no token or the type is one the app doesn't handle.
 */
export function parseAuthLink(search: string): AuthLink | null {
  const params = new URLSearchParams(search)
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  if (!tokenHash) return null
  if (type !== 'invite' && type !== 'recovery') return null
  return { kind: type, tokenHash }
}

import { describe, expect, it } from 'vitest'
import { parseAuthLink } from './index.ts'

describe('Reading an email link', () => {
  it('reads an invite link', () => {
    expect(parseAuthLink('?token_hash=abc123&type=invite')).toEqual({ kind: 'invite', tokenHash: 'abc123' })
  })

  it('reads a reset (recovery) link', () => {
    expect(parseAuthLink('?token_hash=abc123&type=recovery')).toEqual({ kind: 'recovery', tokenHash: 'abc123' })
  })

  it('accepts the query without a leading question mark', () => {
    expect(parseAuthLink('type=invite&token_hash=abc123')).toEqual({ kind: 'invite', tokenHash: 'abc123' })
  })

  it('is not a link when there is no query', () => {
    expect(parseAuthLink('')).toBeNull()
  })

  it('is not a link when the token is missing', () => {
    expect(parseAuthLink('?type=invite')).toBeNull()
  })

  it('is not a link when the token is empty', () => {
    expect(parseAuthLink('?token_hash=&type=recovery')).toBeNull()
  })

  it('is not a link when the type is missing', () => {
    expect(parseAuthLink('?token_hash=abc123')).toBeNull()
  })

  it('is not a link for a type the app does not handle', () => {
    expect(parseAuthLink('?token_hash=abc123&type=magiclink')).toBeNull()
    expect(parseAuthLink('?token_hash=abc123&type=Invite')).toBeNull()
  })

  it('ignores extra parameters', () => {
    expect(parseAuthLink('?utm_source=mail&token_hash=abc123&type=recovery&x=1')).toEqual({
      kind: 'recovery',
      tokenHash: 'abc123',
    })
  })

  it('decodes encoded values', () => {
    expect(parseAuthLink('?token_hash=pkce_a%2Bb%2F%3D&type=%69nvite')).toEqual({ kind: 'invite', tokenHash: 'pkce_a+b/=' })
  })
})

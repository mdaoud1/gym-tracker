import { describe, expect, it } from 'vitest'
import { newUuid } from './newUuid.ts'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('newUuid', () => {
  it('makes a version 4 UUID without crypto.randomUUID (plain-http page on the phone)', () => {
    const insecure = { getRandomValues: (array: Uint8Array<ArrayBuffer>) => globalThis.crypto.getRandomValues(array) }

    const ids = Array.from({ length: 50 }, () => newUuid(insecure))

    for (const id of ids) expect(id).toMatch(UUID_V4)
    expect(new Set(ids).size).toBe(50)
  })

  it('uses crypto.randomUUID when the page has it', () => {
    expect(newUuid({ randomUUID: () => 'from-randomUUID', getRandomValues: (array) => array })).toBe('from-randomUUID')
  })
})

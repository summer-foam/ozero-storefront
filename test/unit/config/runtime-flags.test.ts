import { describe, expect, it } from 'vitest'
import { parsePublicMockFlag } from '../../../config/runtime-flags'

describe('runtime flag parsing', () => {
  it('defaults mock mode on when the public flag is omitted', () => {
    expect(parsePublicMockFlag(undefined)).toBe(true)
  })

  it('turns mock mode off only when explicitly set to false', () => {
    expect(parsePublicMockFlag('false')).toBe(false)
    expect(parsePublicMockFlag('FALSE')).toBe(false)
    expect(parsePublicMockFlag(' true ')).toBe(true)
  })
})

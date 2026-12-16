import { describe, expect, it } from 'vitest'
import { cipherGlyph, errMsg, fromUnits, idHash, toUnits } from './format'

describe('idHash', () => {
  it('matches the canonical vector from the README', () => {
    expect(idHash('NID-4471-1180').toString(16)).toBe('e317ef63dd087f4b5e17505c65646a35')
  })

  it('ignores case and surrounding spaces, so agencies match the same person', () => {
    expect(idHash('  nid-4471-1180 ')).toBe(idHash('NID-4471-1180'))
  })

  it('tells different people apart', () => {
    expect(idHash('NID-4471-1180')).not.toBe(idHash('NID-4471-1181'))
  })

  it('fits the euint128 the contract expects', () => {
    expect(idHash('anything') < 2n ** 128n).toBe(true)
  })
})

describe('token units', () => {
  it('converts to 6-decimal units and back', () => {
    expect(toUnits('1.5')).toBe(1_500_000n)
    expect(toUnits(150)).toBe(150_000_000n)
    expect(toUnits('0')).toBe(0n)
    expect(fromUnits(470_000_000n)).toBe('470')
    expect(fromUnits(undefined)).toBe('-')
  })
})

describe('cipherGlyph', () => {
  it('shows placeholders for missing and unset handles', () => {
    expect(cipherGlyph(undefined)).toBe('••••••')
    expect(cipherGlyph(`0x${'0'.repeat(64)}`)).toBe('∅')
    expect(cipherGlyph('0xabcdef0123456789', 6)).toBe('abcdef')
  })
})

describe('errMsg', () => {
  it('prefers the short message and keeps one line', () => {
    expect(errMsg({ shortMessage: 'User rejected', message: 'long\nstack' })).toBe('User rejected')
    expect(errMsg(new Error('first\nsecond'))).toBe('first')
    expect(errMsg('x'.repeat(400))).toHaveLength(180)
  })
})

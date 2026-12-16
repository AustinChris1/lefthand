import { describe, expect, it } from 'vitest'
import { COOLDOWN_MS, clientIp, parseAddress, throttled } from './_rules'

describe('drip rules', () => {
  it('accepts only a valid address', () => {
    expect(parseAddress({ address: '0xd28Cf67Ed44D9259EF257fF23090B0533E8D3276' })).toBe('0xd28Cf67Ed44D9259EF257fF23090B0533E8D3276')
    expect(parseAddress({ address: '0x123' })).toBeUndefined()
    expect(parseAddress({ address: 42 })).toBeUndefined()
    expect(parseAddress(null)).toBeUndefined()
  })

  it('takes the first forwarded IP', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('1.2.3.4')
    expect(clientIp(new Headers())).toBe('unknown')
  })

  it('throttles an address or IP within the cooldown', () => {
    const now = 1_000_000_000
    const recent = new Map([['0xabc', now - 1000]])
    expect(throttled(recent, ['0xabc', '1.2.3.4'], now)).toBe(true)
    expect(throttled(recent, ['0xdef', '1.2.3.4'], now)).toBe(false)
    expect(throttled(recent, ['0xabc'], now + COOLDOWN_MS)).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { hiddenActivity, hiddenProgram, hiddenRound } from './hidden'

describe('hidden test data', () => {
  it('hides the benchmark and scripted tour programs only', () => {
    expect(hiddenProgram(3n)).toBe(true)
    expect(hiddenProgram(4n)).toBe(true)
    for (const id of [0n, 1n, 2n, 5n]) expect(hiddenProgram(id)).toBe(false)
  })

  it('hides the benchmark round', () => {
    expect(hiddenRound(1n)).toBe(true)
    expect(hiddenRound(0n)).toBe(false)
  })

  it('filters activity by program or by the test agency', () => {
    expect(hiddenActivity({ programId: 3n, householdId: 20n })).toBe(true)
    expect(hiddenActivity({ agency: '0x6DC1e374240D2A90Ea79DFB657C9b1484e65afe6', name: 'Demo relief' })).toBe(true)
    expect(hiddenActivity({ programId: 0n, householdId: 7n })).toBe(false)
  })
})

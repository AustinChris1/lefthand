import { describe, expect, it } from 'vitest'
import { type BenchRow, fitGas, median } from './scale'

const row = (i: number, gas: number, cont?: number): BenchRow => ({ roundIndex: i, checks: Math.min(i, 48), settled: !cont, gasUsed: gas, encryptMs: 1, tx: `0x${i}`, continuation: cont ? { gasUsed: cont, tx: '0x' } : undefined })

describe('fitGas', () => {
  it('recovers base and per-ID cost from a straight line', () => {
    const rows = Array.from({ length: 10 }, (_, i) => row(i, 1_700_000 + 39_500 * i))
    const f = fitGas(rows)
    expect(Math.round(f.base)).toBe(1_700_000)
    expect(Math.round(f.perId)).toBe(39_500)
  })

  it('leaves out enrollments that needed a continuation call', () => {
    const rows = [...Array.from({ length: 5 }, (_, i) => row(i, 1_000 + 10 * i)), row(50, 99_999_999, 500_000)]
    expect(Math.round(fitGas(rows).perId)).toBe(10)
  })
})

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBe(0)
  })
})

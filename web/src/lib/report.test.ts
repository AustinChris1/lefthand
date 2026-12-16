import { isHash } from 'viem'
import { describe, expect, it } from 'vitest'
import type { Report } from './protocol'
import { reportMatches } from './report'
import { LIVE, STEPS, TECH } from './tour'

// The report verified on BSC testnet in the live run.
const live: Report = { funded: 1000_000000n, disbursed: 470_000000n, householdsPaid: 5n, duplicatesBlocked: 0n, overCapRejected: 1n, underfundedRejected: 0n, settledHouseholds: 6, verifiedAt: 1n }
const decrypted = [1000_000000n, 470_000000n, 5n, 0n, 1n, 0n]

describe('reportMatches', () => {
  it('accepts totals that equal the stored report', () => {
    expect(reportMatches(decrypted, live)).toBe(true)
  })

  it('rejects any changed total', () => {
    for (let i = 0; i < 6; i++) {
      const forged = [...decrypted]
      forged[i] += 1n
      expect(reportMatches(forged, live)).toBe(false)
    }
  })

  it('rejects a short list', () => {
    expect(reportMatches(decrypted.slice(0, 5), live)).toBe(false)
  })
})

describe('tour data', () => {
  it('has technical details for every step', () => {
    for (const s of STEPS) expect(TECH[s.key].length).toBeGreaterThan(0)
  })

  it('points at real transaction hashes', () => {
    for (const h of [LIVE.fund.tx, LIVE.enroll.tx, LIVE.duplicate.tx, LIVE.report.publish, LIVE.report.verify]) expect(isHash(h)).toBe(true)
  })

  it('replays a duplicate typed differently from the original', () => {
    expect(LIVE.duplicate.typed).not.toBe(LIVE.duplicate.original)
    expect(LIVE.duplicate.typed.trim().toLowerCase()).toBe(LIVE.duplicate.original.toLowerCase())
  })
})

import { describe, expect, it } from 'vitest'
import { type Action, RECEIPTS, receiptFor } from './receipts'

const who = (a: Action, what: string) => receiptFor(a).canOpen.find((x) => x.what === what)?.who ?? []

describe('privacy receipts', () => {
  it('covers every action with a title', () => {
    for (const r of Object.values(RECEIPTS)) expect(r.title.length).toBeGreaterThan(0)
  })

  it('never lets anyone open an ID hash', () => {
    expect(who('enroll', 'ID hash')).toEqual(['No one'])
  })

  it('lets the recipient open the payout but not the entitlement', () => {
    expect(who('enroll', 'Payout')).toContain('Recipient')
    expect(who('enroll', 'Entitlement')).not.toContain('Recipient')
  })

  it('keeps donation amounts out of the public column', () => {
    expect(receiptFor('fund').public).not.toContain('Amount')
    expect(receiptFor('fund').sealed).toContain('Amount')
  })

  it('says honestly that the recipient wallet is public', () => {
    expect(receiptFor('enroll').public).toContain('Recipient wallet')
  })
})

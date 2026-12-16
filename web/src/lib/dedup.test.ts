import { type Hex, type Log, encodeAbiParameters, encodeEventTopics, zeroAddress } from 'viem'
import { describe, expect, it } from 'vitest'
import { lefthandAbi } from './abi'
import { dedupFromLogs } from './dedup'

const address = '0xdC4512EcC16D0EF5C6FF99D022f940759cF385f7'

function log(eventName: 'Enrolled' | 'DedupProgress' | 'Settled', args: Record<string, unknown>, data: Hex = '0x'): Log {
  const topics = encodeEventTopics({ abi: lefthandAbi, eventName, args } as never) as [Hex, ...Hex[]]
  return { address, topics, data, blockHash: null, blockNumber: null, logIndex: null, transactionHash: null, transactionIndex: null, removed: false }
}

const enrolled = (householdId: bigint, roundIndex: number) =>
  log('Enrolled', { programId: 0n, householdId, recipient: zeroAddress }, encodeAbiParameters([{ type: 'uint32' }], [roundIndex]))
const progress = (householdId: bigint, checked: number, total: number) =>
  log('DedupProgress', { householdId }, encodeAbiParameters([{ type: 'uint32' }, { type: 'uint32' }], [checked, total]))
const settled = (householdId: bigint) => log('Settled', { householdId, programId: 0n })

describe('dedupFromLogs', () => {
  it('reads a settled enrollment that compared against every earlier ID', () => {
    expect(dedupFromLogs([enrolled(6n, 6), progress(6n, 6, 6), settled(6n)])).toEqual({ householdId: 6n, checked: 6, total: 6, settled: true })
  })

  it('reports a large round that still needs a continuation call', () => {
    expect(dedupFromLogs([enrolled(60n, 52), progress(60n, 48, 52)])).toEqual({ householdId: 60n, checked: 48, total: 52, settled: false })
  })

  it('treats the first ID in a round as nothing to compare', () => {
    expect(dedupFromLogs([enrolled(0n, 0), settled(0n)])).toEqual({ householdId: 0n, checked: 0, total: 0, settled: true })
  })

  it('ignores transactions that are not enrollments', () => {
    expect(dedupFromLogs([settled(3n)])).toBeUndefined()
    expect(dedupFromLogs([])).toBeUndefined()
  })
})

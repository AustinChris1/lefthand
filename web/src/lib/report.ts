import { type Address, type Hex, parseAbiItem, parseEventLogs } from 'viem'
import deployment from '../deployment.json'
import { lefthandAbi } from './abi'
import { lefthandAddress } from './config'
import { publicDecrypt } from './fhe'
import type { Report } from './protocol'
import { publicClient } from './wallet'

const published = parseAbiItem('event ReportPublished(uint256 indexed programId, bytes32[] handles, uint32 settledHouseholds)')
export const REPORT_FIELDS = ['funded', 'disbursed', 'householdsPaid', 'duplicatesBlocked', 'overCapRejected', 'underfundedRejected'] as const

/** True when six publicly decrypted totals equal the report stored on-chain. */
export function reportMatches(values: readonly bigint[], r: Report) {
  return values.length === 6 && REPORT_FIELDS.every((k, i) => values[i] === r[k])
}

export async function handlesFromTx(tx: Hex): Promise<Hex[]> {
  const r = await publicClient.getTransactionReceipt({ hash: tx })
  const ev = parseEventLogs({ abi: lefthandAbi, logs: r.logs, eventName: 'ReportPublished' })[0]
  if (!ev) throw new Error('No report in that transaction')
  return [...(ev.args as { handles: readonly Hex[] }).handles]
}

// The public RPC caps eth_getLogs at 10k blocks.
export async function latestPublishedHandles(programId: bigint): Promise<Hex[]> {
  const floor = BigInt(deployment.deployBlock)
  let to = await publicClient.getBlockNumber()
  while (to >= floor) {
    const from = to - 9_999n > floor ? to - 9_999n : floor
    const logs = await publicClient.getLogs({ address: lefthandAddress as Address, event: published, args: { programId }, fromBlock: from, toBlock: to })
    if (logs.length) return [...logs[logs.length - 1].args.handles!]
    to = from - 1n
  }
  throw new Error('No published report found')
}

/** Anyone can re-derive the totals from Zama's KMS and compare them to what the contract stored. */
export async function recheck(handles: Hex[], r: Report) {
  const { values } = await publicDecrypt(handles)
  return { values, match: reportMatches(values, r) }
}

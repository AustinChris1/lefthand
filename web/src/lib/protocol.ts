import { useCallback, useEffect, useState } from 'react'
import type { Address, Hex, WalletClient } from 'viem'
import { lefthandAbi, tokenAbi } from './abi'
import { chain, lefthandAddress, tokenAddress } from './config'
import { publicClient } from './wallet'

export type Round = { id: bigint; name: string; open: boolean; identifiers: bigint }
export type Program = {
  id: bigint
  name: string
  agency: Address
  token: Address
  roundId: bigint
  cap: bigint
  auditor: Address
  enrolled: number
  settled: number
  settledAtLastReport: number
}
export type Household = {
  id: bigint
  programId: bigint
  recipient: Address
  roundIndex: number
  checked: number
  status: number
  entitlement: Hex
  duplicate: Hex
  payout: Hex
}
export type Report = {
  funded: bigint
  disbursed: bigint
  householdsPaid: bigint
  duplicatesBlocked: bigint
  overCapRejected: bigint
  underfundedRejected: bigint
  settledHouseholds: number
  verifiedAt: bigint
}
export type ProgramReports = { verified?: Report; pending: Hex[]; pendingSettled: number }

export type Protocol = {
  coordinator?: Address
  selfServe: boolean
  agencyNames: Record<string, string>
  rounds: Round[]
  programs: Program[]
  households: Household[]
  reports: Record<string, ProgramReports>
}

const lh = { address: lefthandAddress as Address, abi: lefthandAbi } as const

async function load(): Promise<Protocol> {
  const [coordinator, selfServe, roundCount, programCount, householdCount] = await publicClient.multicall({
    allowFailure: false,
    contracts: [
      { ...lh, functionName: 'coordinator' },
      { ...lh, functionName: 'selfServeAgencies' },
      { ...lh, functionName: 'roundCount' },
      { ...lh, functionName: 'programCount' },
      { ...lh, functionName: 'householdCount' },
    ],
  })
  const range = (n: bigint) => Array.from({ length: Number(n) }, (_, i) => BigInt(i))
  const [roundsRaw, programsRaw, householdsRaw] = await Promise.all([
    publicClient.multicall({ allowFailure: false, contracts: range(roundCount).map((id) => ({ ...lh, functionName: 'getRound', args: [id] }) as const) }),
    publicClient.multicall({ allowFailure: false, contracts: range(programCount).map((id) => ({ ...lh, functionName: 'getProgram', args: [id] }) as const) }),
    publicClient.multicall({ allowFailure: false, contracts: range(householdCount).map((id) => ({ ...lh, functionName: 'getHousehold', args: [id] }) as const) }),
  ])
  const rounds = (roundsRaw as unknown as [string, boolean, bigint][]).map(([name, open, identifiers], i) => ({ id: BigInt(i), name, open, identifiers }))
  const programs = (programsRaw as unknown as [string, Address, Address, bigint, bigint, Address, number, number, number][]).map(
    ([name, agency, token, roundId, cap, auditor, enrolled, settled, settledAtLastReport], i) => ({
      id: BigInt(i), name, agency, token, roundId, cap, auditor, enrolled, settled, settledAtLastReport,
    }),
  )
  const households = (householdsRaw as unknown as [bigint, Address, number, number, number, Hex, Hex, Hex][]).map(
    ([programId, recipient, roundIndex, checked, status, entitlement, duplicate, payout], i) => ({
      id: BigInt(i), programId, recipient, roundIndex, checked, status, entitlement, duplicate, payout,
    }),
  )
  const [verified, pending, names] = await Promise.all([
    publicClient.multicall({ allowFailure: false, contracts: programs.map((p) => ({ ...lh, functionName: 'getVerifiedReport', args: [p.id] }) as const) }),
    publicClient.multicall({ allowFailure: false, contracts: programs.map((p) => ({ ...lh, functionName: 'getPendingReport', args: [p.id] }) as const) }),
    publicClient.multicall({ allowFailure: false, contracts: [...new Set(programs.map((p) => p.agency))].map((a) => ({ ...lh, functionName: 'agencyName', args: [a] }) as const) }),
  ])
  const reports: Record<string, ProgramReports> = {}
  programs.forEach((p, i) => {
    const v = verified[i] as unknown as Report
    const [handles, settled] = pending[i] as unknown as [Hex[], number]
    reports[p.id.toString()] = { verified: v.verifiedAt > 0n ? v : undefined, pending: [...handles], pendingSettled: settled }
  })
  const agencyNames: Record<string, string> = {}
  ;[...new Set(programs.map((p) => p.agency))].forEach((a, i) => (agencyNames[a.toLowerCase()] = names[i] as string))
  return { coordinator, selfServe, agencyNames, rounds, programs, households, reports }
}

let cache: Protocol | undefined
const listeners = new Set<() => void>()
export const refreshAll = () => listeners.forEach((f) => f())

export function useProtocol() {
  const [data, setData] = useState<Protocol | undefined>(cache)
  const [error, setError] = useState<string>()
  const reload = useCallback(async () => {
    if (!lefthandAddress) return
    try {
      const d = await load()
      cache = d
      setData(d)
      setError(undefined)
    } catch (e) {
      setError((e as Error).message?.split('\n')[0])
    }
  }, [])
  useEffect(() => {
    reload()
    listeners.add(reload)
    const t = setInterval(reload, 15000)
    return () => {
      listeners.delete(reload)
      clearInterval(t)
    }
  }, [reload])
  return { data, error, reload }
}

export async function readIsAgency(account: Address) {
  return publicClient.readContract({ ...lh, functionName: 'isAgency', args: [account] })
}

/** Sends a Lefthand or token write and waits for inclusion. */
export async function send(
  wallet: WalletClient,
  target: 'lefthand' | 'token',
  functionName: string,
  args: readonly unknown[],
): Promise<Hex> {
  const account = wallet.account
  if (!account) throw new Error('Connect a wallet first')
  const address = (target === 'lefthand' ? lefthandAddress : tokenAddress) as Address
  const abi = (target === 'lefthand' ? lefthandAbi : tokenAbi) as never
  const { request } = await publicClient.simulateContract({ address, abi, functionName, args, account } as never)
  const hash = await wallet.writeContract({ ...(request as object), chain, account } as never)
  const receipt = await publicClient.waitForTransactionReceipt({ hash })
  if (receipt.status !== 'success') throw new Error('Transaction reverted')
  refreshAll()
  return hash
}

export const statusLabel = ['None', 'Checking', 'Settled'] as const

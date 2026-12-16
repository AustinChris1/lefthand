import { type Address, type Hex, parseAbi } from 'viem'
import { publicClient } from './wallet'

// Zama ACL on BSC testnet: the on-chain source of truth for who may decrypt a handle.
export const ACL_ADDRESS = '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36' as const
const aclAbi = parseAbi([
  'function isAllowed(bytes32 handle, address account) view returns (bool)',
  'function isAllowedForDecryption(bytes32 handle) view returns (bool)',
])

const ZERO = /^0x0+$/

/** For each handle: public flag plus one flag per account, read live from the ACL. */
export async function checkAccess(handles: Hex[], accounts: (Address | undefined)[]) {
  const calls = handles.flatMap((h) => [
    { address: ACL_ADDRESS, abi: aclAbi, functionName: 'isAllowedForDecryption', args: [h] } as const,
    ...accounts.map((a) => ({ address: ACL_ADDRESS, abi: aclAbi, functionName: 'isAllowed', args: [h, a ?? '0x0000000000000000000000000000000000000000'] }) as const),
  ])
  const live = handles.some((h) => !ZERO.test(h))
  const res = live ? await publicClient.multicall({ allowFailure: true, contracts: calls }) : []
  const per = accounts.length + 1
  return handles.map((h, i) => {
    if (ZERO.test(h)) return { initialized: false, pub: false, accounts: accounts.map(() => false) }
    const slice = res.slice(i * per, i * per + per).map((r) => r.status === 'success' && r.result === true)
    return { initialized: true, pub: slice[0], accounts: accounts.map((a, j) => Boolean(a) && slice[j + 1]) }
  })
}

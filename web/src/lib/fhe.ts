import type { Address, Hex, WalletClient } from 'viem'
import { rpcUrl, sepoliaRpcUrl } from './config'

// The SDK is ~2 MB of WASM, so it loads only when a role first encrypts or decrypts.
type Client = Awaited<ReturnType<typeof build>>
let clientPromise: Promise<Client> | undefined

async function build() {
  const [sdk, chains, viem, viemChains] = await Promise.all([
    import('@fhevm/sdk/viem'),
    import('@fhevm/sdk/chains'),
    import('viem'),
    import('viem/chains'),
  ])
  if (!sdk.hasFhevmRuntimeConfig()) {
    sdk.setFhevmRuntimeConfig({ wasmAssetLoadMode: 'embedded-base64', singleThread: true })
  }
  const publicClient = viem.createPublicClient({ chain: viemChains.bscTestnet, transport: viem.http(rpcUrl) })
  const sepoliaClient = viem.createPublicClient({ chain: viemChains.sepolia, transport: viem.http(sepoliaRpcUrl) })
  const client = sdk.createFhevmClient({
    publicClient,
    chain: chains.bscTestnet,
    options: { keyVerification: { chain: chains.sepolia, client: sepoliaClient } },
  })
  await client.ready
  return client
}

export function fhe(): Promise<Client> {
  clientPromise ??= build().catch((e) => {
    clientPromise = undefined
    throw e
  })
  return clientPromise
}

export type EncInput = { type: 'euint64' | 'euint128' | 'ebool'; value: bigint | boolean }

export async function encrypt(contractAddress: Address, userAddress: Address, values: EncInput[]) {
  const c = await fhe()
  const r = await c.encryptValues({ values, contractAddress, userAddress })
  return { handles: r.encryptedValues.map((h) => h as unknown as Hex), inputProof: r.inputProof as Hex }
}

const ZERO = /^0x0+$/

type Permit = { kp: unknown; permit: unknown; contract: string; account: string; expires: number }
const permits = new Map<string, Permit>()

/** User decryption: one wallet signature per contract per session, then the KMS re-encrypts to our transport key. */
export async function userDecrypt(
  wallet: WalletClient,
  contractAddress: Address,
  handles: Hex[],
): Promise<(bigint | boolean | undefined)[]> {
  const account = wallet.account?.address
  if (!account) throw new Error('Connect a wallet first')
  const live = handles.filter((h) => h && !ZERO.test(h))
  if (live.length === 0) return handles.map(() => undefined)
  const c = await fhe()
  const key = `${account}:${contractAddress}`.toLowerCase()
  let p = permits.get(key)
  const now = Math.floor(Date.now() / 1000)
  if (!p || p.expires < now + 60) {
    const kp = await c.generateTransportKeyPair()
    const startTimestamp = now - 60
    const durationSeconds = 24 * 3600
    const permit = await c.signLegacyDecryptionPermit({
      contractAddresses: [contractAddress],
      startTimestamp,
      durationSeconds,
      signerAddress: account,
      signer: wallet as never,
      transportKeyPair: kp,
    })
    p = { kp, permit, contract: contractAddress, account, expires: startTimestamp + durationSeconds }
    permits.set(key, p)
  }
  const values = await c.decryptValues({
    encryptedValues: live,
    contractAddress,
    transportKeyPair: p.kp as never,
    signedPermit: p.permit as never,
  })
  const out = new Map(live.map((h, i) => [h, values[i]?.value as bigint | boolean]))
  return handles.map((h) => out.get(h))
}

/** Public decryption of handles marked publicly decryptable, with the KMS signatures for on-chain checks. */
export async function publicDecrypt(handles: Hex[]) {
  const c = await fhe()
  const r = await c.decryptPublicValuesWithSignatures({ encryptedValues: handles })
  return {
    values: r.clearValues.map((v) => v.value as bigint),
    abiEncodedCleartexts: r.checkSignaturesArgs.abiEncodedCleartexts as Hex,
    decryptionProof: r.checkSignaturesArgs.decryptionProof as Hex,
  }
}

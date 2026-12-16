// Sends judges a little tBNB so they can try every role without a faucet.
import { createPublicClient, createWalletClient, formatEther, http, isAddress, parseEther } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { bscTestnet } from 'viem/chains'

const RPC = process.env.BSC_TESTNET_RPC_URL || 'https://bsc-testnet-rpc.publicnode.com'
const AMOUNT = parseEther('0.005')
const ENOUGH = parseEther('0.003')
const recent = new Map<string, number>()

const json = (body: unknown, status = 200) => Response.json(body, { status })

export async function POST(req: Request): Promise<Response> {
  const key = process.env.DRIP_PRIVATE_KEY as `0x${string}` | undefined
  if (!key) return json({ error: 'Drip not configured' }, 503)
  const { address } = (await req.json().catch(() => ({}))) as { address?: string }
  if (!address || !isAddress(address)) return json({ error: 'Invalid address' }, 400)

  // Best-effort throttle per warm instance; the balance check below is the real guard.
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const now = Date.now()
  for (const k of [address.toLowerCase(), ip]) {
    if ((recent.get(k) ?? 0) > now - 10 * 60_000) return json({ error: 'Try again in a few minutes' }, 429)
  }

  const pub = createPublicClient({ chain: bscTestnet, transport: http(RPC) })
  const balance = await pub.getBalance({ address })
  if (balance >= ENOUGH) return json({ error: `Already has ${formatEther(balance)} tBNB` }, 409)

  const wallet = createWalletClient({ account: privateKeyToAccount(key), chain: bscTestnet, transport: http(RPC) })
  try {
    const hash = await wallet.sendTransaction({ to: address, value: AMOUNT })
    recent.set(address.toLowerCase(), now)
    recent.set(ip, now)
    await pub.waitForTransactionReceipt({ hash, timeout: 30_000 })
    return json({ hash, amount: formatEther(AMOUNT) })
  } catch (e) {
    return json({ error: String((e as Error).message).split('\n')[0] }, 502)
  }
}

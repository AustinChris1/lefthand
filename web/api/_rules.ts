import { isAddress, parseEther } from 'viem'

export const AMOUNT = parseEther('0.005')
export const ENOUGH = parseEther('0.003')
export const COOLDOWN_MS = 10 * 60_000

export function parseAddress(body: unknown): `0x${string}` | undefined {
  const a = (body as { address?: unknown } | null)?.address
  return typeof a === 'string' && isAddress(a) ? a : undefined
}

export const clientIp = (headers: Headers) => headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

/** True if any key was served within the cooldown. */
export function throttled(recent: Map<string, number>, keys: string[], now: number) {
  return keys.some((k) => (recent.get(k) ?? 0) > now - COOLDOWN_MS)
}

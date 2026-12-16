import { type Hex, keccak256, toHex } from 'viem'
import { TOKEN_DECIMALS, explorer } from './config'

export const short = (a?: string, n = 4) => (a ? `${a.slice(0, 2 + n)}…${a.slice(-n)}` : '')

export const toUnits = (v: string | number) => BigInt(Math.round(Number(v) * 10 ** TOKEN_DECIMALS))

export function fromUnits(v: bigint | number | undefined): string {
  if (v === undefined) return '-'
  const n = Number(v) / 10 ** TOKEN_DECIMALS
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

export const txUrl = (h: string) => `${explorer}/tx/${h}`
export const addrUrl = (a: string) => `${explorer}/address/${a}`

/** Canonical 128-bit household id: first 16 bytes of keccak256(trimmed, lowercased identity). */
export function idHash(identity: string): bigint {
  return BigInt(keccak256(toHex(identity.trim().toLowerCase())).slice(0, 34))
}

/** A handle as a stand-in glyph string, so ciphertext looks like ciphertext. */
export function cipherGlyph(h?: Hex | string, len = 10) {
  if (!h) return '••••••'
  if (/^0x0+$/.test(h)) return '∅'
  return h.slice(2, 2 + len)
}

export function errMsg(e: unknown): string {
  const any = e as { shortMessage?: string; message?: string; cause?: { shortMessage?: string } }
  const m = any?.shortMessage || any?.cause?.shortMessage || any?.message || String(e)
  return m.split('\n')[0].slice(0, 180)
}

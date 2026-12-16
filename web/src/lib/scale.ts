// HCU limits read live from Zama's HCULimit contract on BSC testnet; usage from the Hardhat test at 48 checks.
export const HCU = {
  perTxLimit: 20_000_000,
  depthLimit: 5_000_000,
  heaviestEnroll: 8_987_230,
  heaviestDepth: 1_748_002,
}

export type BenchRow = { roundIndex: number; checks: number; settled: boolean; gasUsed: number; encryptMs: number; tx: string; continuation?: { gasUsed: number; tx: string } }

/** Least-squares gas = base + perId * checks, over enrollments that finished in one transaction. */
export function fitGas(rows: BenchRow[]) {
  const pts = rows.filter((r) => !r.continuation && r.checks === r.roundIndex)
  const n = pts.length
  if (n < 2) return { base: 0, perId: 0 }
  const mx = pts.reduce((a, r) => a + r.checks, 0) / n
  const my = pts.reduce((a, r) => a + r.gasUsed, 0) / n
  const sxy = pts.reduce((a, r) => a + (r.checks - mx) * (r.gasUsed - my), 0)
  const sxx = pts.reduce((a, r) => a + (r.checks - mx) ** 2, 0)
  const perId = sxy / sxx
  return { base: my - perId * mx, perId }
}

export function median(xs: number[]) {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

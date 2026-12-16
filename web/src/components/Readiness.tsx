import { motion, useReducedMotion } from 'framer-motion'
import { Cpu, ExternalLink, Gauge, Globe, Layers, Timer } from 'lucide-react'
import { useState } from 'react'
import bench from '../benchmark.json'
import { txUrl } from '../lib/format'
import { type BenchRow, HCU, fitGas, median } from '../lib/scale'
import { Rise, cx } from './ui'

const rows = bench.enrolls as BenchRow[]
const fit = fitGas(rows)
const W = 640
const H = 240
const M = { l: 40, r: 8, t: 12, b: 26 }
const pw = W - M.l - M.r
const ph = H - M.t - M.b
const total = (r: BenchRow) => r.gasUsed + (r.continuation?.gasUsed ?? 0)
const yMax = Math.ceil(Math.max(...rows.map(total)) / 1e6) * 1e6
const y = (g: number) => M.t + ph - (g / yMax) * ph
const slot = pw / rows.length
const bw = Math.max(2, slot - 2)
const mg = (g: number) => `${(g / 1e6).toFixed(2)}M`

// Bar with a rounded top and a flat end on the baseline.
function bar(x: number, top: number, bottom: number, r = 2) {
  const h = bottom - top
  if (h <= r) return `M${x},${bottom}V${top}H${x + bw}V${bottom}Z`
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${bottom}Z`
}

function Chart() {
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number>()
  const h = hover !== undefined ? rows[hover] : undefined
  const limitX = M.l + bench.maxChecksPerTx * slot
  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-1" />Enroll transaction</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-chart-2" />Continuation call</span>
      </div>
      <div className="-mx-1 overflow-x-auto px-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[560px]" role="img" aria-label="Gas per enrollment as the round grows" onMouseLeave={() => setHover(undefined)}>
        {Array.from({ length: yMax / 1e6 + 1 }, (_, i) => i * 1e6).map((g) => (
          <g key={g}>
            <line x1={M.l} x2={W - M.r} y1={y(g)} y2={y(g)} className="stroke-line" strokeWidth={1} />
            <text x={M.l - 6} y={y(g) + 3} textAnchor="end" className="fill-muted text-[10px]">{g === 0 ? '0' : `${g / 1e6}M`}</text>
          </g>
        ))}
        {[0, 12, 24, 36, 48, 59].map((i) => (
          <text key={i} x={M.l + i * slot + bw / 2} y={H - 8} textAnchor="middle" className="fill-muted text-[10px]">{i}</text>
        ))}
        <line x1={limitX - 1} x2={limitX - 1} y1={M.t} y2={M.t + ph} className="stroke-muted" strokeDasharray="3 3" strokeWidth={1} />
        <text x={limitX - 5} y={M.t + 10} textAnchor="end" className="fill-muted text-[10px]">{bench.maxChecksPerTx} per tx</text>
        {rows.map((r, i) => {
          const x = M.l + i * slot + 1
          const yb = M.t + ph
          const ye = y(r.gasUsed)
          return (
            <motion.g key={i} initial={{ opacity: 0 }} whileInView={{ opacity: hover === undefined || hover === i ? 1 : 0.45 }} viewport={{ once: true }} transition={{ delay: reduce ? 0 : i * 0.012 }}>
              <path d={r.continuation ? `M${x},${yb}V${ye}H${x + bw}V${yb}Z` : bar(x, ye, yb)} className="fill-chart-1" />
              {r.continuation && <path d={bar(x, y(total(r)), ye - 2)} className="fill-chart-2" />}
              <rect x={x - 1} y={M.t} width={slot} height={ph} fill="transparent" onMouseEnter={() => setHover(i)} />
            </motion.g>
          )
        })}
        <text x={W - M.r} y={y(total(rows[rows.length - 1])) - 6} textAnchor="end" className="fill-ink text-[10px] font-semibold">{mg(total(rows[rows.length - 1]))}</text>
      </svg>
      </div>
      <div className="mt-1 text-center text-[11px] text-muted">Earlier IDs in the round</div>
      {h && hover !== undefined && (
        <div className="pointer-events-none absolute top-16 rounded-xl border border-line bg-ground px-3 py-2 text-xs shadow-lg"
          style={{ left: `clamp(0px, calc(${((M.l + hover * slot) / W) * 100}% - 70px), calc(100% - 160px))` }}>
          <div className="font-semibold">{h.roundIndex} earlier IDs</div>
          <div className="text-muted">{h.checks} comparisons · {mg(h.gasUsed)} gas</div>
          {h.continuation && <div className="text-muted">+ {mg(h.continuation.gasUsed)} to finish</div>}
        </div>
      )}
    </div>
  )
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = (used / limit) * 100
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs"><span className="text-muted">{label}</span><span className="font-semibold">{pct.toFixed(0)}%</span></div>
      <div className="mt-1.5 h-2 rounded-full bg-panel-2">
        <motion.div className="h-2 rounded-full bg-chart-1" initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <div className="mt-1 text-[11px] text-muted">{(used / 1e6).toFixed(2)}M of {(limit / 1e6).toFixed(0)}M</div>
    </div>
  )
}

export function Readiness({ className }: { className?: string }) {
  const tiles = [
    { icon: Layers, n: `+${(fit.perId / 1000).toFixed(1)}k`, k: 'gas per earlier ID' },
    { icon: Gauge, n: mg(fit.base), k: 'gas for the first ID' },
    { icon: Timer, n: `${(median(rows.map((r) => r.encryptMs)) / 1000).toFixed(0)}s`, k: 'to encrypt, median' },
    { icon: Globe, n: 'BSC 56', k: "in Zama's config, same code" },
  ]
  return (
    <section className={cx('mx-auto max-w-6xl px-4 py-24 sm:px-6', className)}>
      <Rise>
        <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Measured, not promised.</h2>
        <p className="mt-2 text-muted">{rows.length} real enrollments on BSC testnet. Gas grows in a straight line; big rounds split across transactions.</p>
      </Rise>
      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Rise className="rounded-3xl border border-line bg-panel/60 p-5">
          <Chart />
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">Data</summary>
            <div className="mt-2 max-h-56 overflow-auto">
              <table className="w-full text-xs">
                <thead className="text-muted"><tr><th className="py-1 text-left">Earlier IDs</th><th className="text-right">Enroll gas</th><th className="text-right">Continuation</th><th className="text-right">Tx</th></tr></thead>
                <tbody className="cipher">
                  {rows.map((r) => (
                    <tr key={r.tx} className="border-t border-line">
                      <td className="py-1">{r.roundIndex}</td>
                      <td className="text-right">{r.gasUsed.toLocaleString()}</td>
                      <td className="text-right">{r.continuation ? r.continuation.gasUsed.toLocaleString() : '-'}</td>
                      <td className="text-right"><a className="inline-flex text-accent" href={txUrl(r.tx)} target="_blank" rel="noreferrer" aria-label="transaction"><ExternalLink className="size-3" /></a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Rise>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            {tiles.map((t, i) => (
              <Rise key={t.k} delay={i * 0.05} className="rounded-2xl border border-line p-4">
                <t.icon className="size-5 text-accent-2" />
                <div className="mt-2 font-display text-2xl font-bold">{t.n}</div>
                <div className="text-xs text-muted">{t.k}</div>
              </Rise>
            ))}
          </div>
          <Rise delay={0.2} className="grid gap-4 rounded-2xl border border-line p-4">
            <div className="flex items-center gap-2 text-sm font-semibold"><Cpu className="size-4" />Heaviest enroll vs Zama limits</div>
            <Meter label="Compute per transaction" used={HCU.heaviestEnroll} limit={HCU.perTxLimit} />
            <Meter label="Sequential depth" used={HCU.heaviestDepth} limit={HCU.depthLimit} />
          </Rise>
        </div>
      </div>
    </section>
  )
}

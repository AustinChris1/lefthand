import { motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight, BadgeCheck, Building2, Copy, Eye, EyeOff, Fingerprint, HandCoins, HeartHandshake, Lock, ScanEye, Send, ShieldCheck, ShieldX, UserX, Users,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Readiness } from '../components/Readiness'
import { hiddenProgram } from '../lib/hidden'
import { ActivityFeed } from '../components/ActivityFeed'
import { Logo, Mark } from '../components/Mark'
import { CountUp, Rise, ThemeToggle, cx } from '../components/ui'
import { isDeployed } from '../lib/config'
import { useProtocol } from '../lib/protocol'

gsap.registerPlugin(ScrollTrigger)

const HEX = '0123456789abcdef'
const randHex = (n: number) => Array.from({ length: n }, () => HEX[Math.floor(Math.random() * 16)]).join('')

function CipherTicker({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  const [s, setS] = useState(() => randHex(12))
  useEffect(() => {
    if (reduce) return
    const t = setInterval(() => setS(randHex(12)), 140)
    return () => clearInterval(t)
  }, [reduce])
  return <span className={cx('cipher', className)}>0x{s}</span>
}

function FloatChip({ icon, label, className, delay }: { icon: React.ReactNode; label: string; className: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: [0, -8, 0] }}
      transition={{ opacity: { delay, duration: 0.5 }, y: { delay, duration: 5, repeat: Infinity, ease: 'easeInOut' } }}
      className={cx('absolute flex items-center gap-2 rounded-full border border-line bg-ground/90 px-3 py-2 text-xs shadow-sm backdrop-blur', className)}
    >
      {icon}
      <span className="font-medium">{label}</span>
      <CipherTicker className="text-muted" />
    </motion.div>
  )
}

function Hero() {
  return (
    <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
      <div>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs font-medium">
          <Lock className="size-3.5 text-accent-2" /> Zama FHE · BNB Chain
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight sm:text-7xl"
        >
          Give with the right hand.
          <span className="block text-muted">The left never knows.</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-6 max-w-lg text-lg text-muted">
          Stop duplicate aid without exposing anyone's beneficiary list. Totals anyone can verify.
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 }} className="mt-8 flex flex-wrap gap-3">
          <Link to="/app" className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-ground transition active:scale-[0.97]">
            See it work <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </Link>
          <a href="#how" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-6 font-semibold transition hover:bg-panel">
            How it works
          </a>
        </motion.div>
      </div>
      <div className="relative mx-auto aspect-square w-full max-w-[440px]">
        <div className="absolute inset-6 rounded-[3rem] bg-panel" />
        <div className="absolute inset-0 grid place-items-center">
          <Mark size={240} animate />
        </div>
        <FloatChip icon={<Lock className="size-3.5 text-accent" />} label="entitlement" className="left-0 top-10" delay={1.2} />
        <FloatChip icon={<Fingerprint className="size-3.5 text-accent-2" />} label="id hash" className="right-0 bottom-24" delay={1.5} />
        <FloatChip icon={<Send className="size-3.5 text-accent" />} label="payout" className="bottom-8 left-6" delay={1.8} />
      </div>
    </section>
  )
}

const problems = [
  { icon: UserX, t: 'Lists leak', d: 'Beneficiary rolls expose the most vulnerable.' },
  { icon: Copy, t: 'Lists stay siloed', d: 'Agencies cannot share, so households double-enroll.' },
  { icon: EyeOff, t: 'Donors fly blind', d: 'Totals arrive as PDFs, not proofs.' },
]

function LiveStrip() {
  const { data } = useProtocol()
  if (!isDeployed) return null
  const progs = data?.programs.filter((p) => !hiddenProgram(p.id)) ?? []
  const settled = progs.reduce((a, p) => a + p.settled, 0)
  // One sealed ID per enrollment.
  const ids = data?.households.filter((h) => !hiddenProgram(h.programId)).length ?? 0
  const disbursed = data ? progs.reduce((a, p) => a + Number(data.reports[p.id.toString()]?.verified?.disbursed ?? 0n), 0) / 1e6 : 0
  const stats = [
    { icon: Building2, k: 'agencies', n: new Set(progs.map((p) => p.agency.toLowerCase())).size },
    { icon: Fingerprint, k: 'sealed IDs', n: ids },
    { icon: ShieldCheck, k: 'households settled', n: settled },
    { icon: BadgeCheck, k: 'ltUSD proven disbursed', n: disbursed },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <Rise>
        <div className="grid gap-4 rounded-[2rem] border border-line p-5 lg:grid-cols-[1fr_380px] lg:p-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-accent" />
              </span>
              Live on BSC testnet
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map((x) => (
                <div key={x.k} className="rounded-2xl bg-panel p-4">
                  <x.icon className="size-5 text-accent-2" />
                  <div className="mt-2 font-display text-3xl font-bold"><CountUp value={x.n} format={(n) => Math.round(n).toLocaleString()} /></div>
                  <div className="text-xs text-muted">{x.k}</div>
                </div>
              ))}
            </div>
            <Link to="/app/ledger" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
              Open the ledger <ArrowRight className="size-4" />
            </Link>
          </div>
          <ActivityFeed names={data?.agencyNames ?? {}} limit={5} className="border-0 bg-panel" />
        </div>
      </Rise>
    </section>
  )
}

function Problems() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="grid gap-4 md:grid-cols-3">
        {problems.map((p, i) => (
          <Rise key={p.t} delay={i * 0.07}>
            <div className="h-full rounded-3xl border border-line p-6">
              <p.icon className="size-7 text-accent-2" />
              <h3 className="mt-4 font-display text-2xl font-bold">{p.t}</h3>
              <p className="mt-1 text-muted">{p.d}</p>
            </div>
          </Rise>
        ))}
      </div>
    </section>
  )
}

const steps = [
  { icon: HandCoins, t: 'Fund', d: 'Donor encrypts the amount in the browser.' },
  { icon: Building2, t: 'Enroll', d: 'Agency seals entitlement and ID hash.' },
  { icon: Fingerprint, t: 'Dedup', d: 'Encrypted IDs compared across every agency.' },
  { icon: HeartHandshake, t: 'Pay', d: 'Eligible, under cap, funded: paid. Else a sealed zero.' },
  { icon: BadgeCheck, t: 'Prove', d: 'After 5 households, totals decrypt with KMS proofs.' },
]

function HowItWorks() {
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const reduce = useReducedMotion()
  useLayoutEffect(() => {
    if (reduce || !root.current) return
    // Pin only where all five steps fit in one viewport.
    if (!window.matchMedia('(min-width: 768px)').matches) {
      setActive(steps.length - 1)
      return
    }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=220%',
          scrub: 0.6,
          pin: true,
          onUpdate: (s) => setActive(Math.min(steps.length - 1, Math.floor(s.progress * steps.length))),
        },
      })
      tl.fromTo('.how-line', { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0)
      tl.fromTo('.how-gift', { left: '0%' }, { left: '100%', ease: 'none' }, 0)
    }, root)
    return () => ctx.revert()
  }, [reduce])
  return (
    <section id="how" ref={root} className="relative flex min-h-dvh flex-col justify-center overflow-hidden bg-ink py-20 text-ground">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">Sealed from end to end.</h2>
        <div className="relative mx-4 mt-16 hidden h-1 md:block">
          <div className="absolute inset-0 rounded-full bg-ground/15" />
          <div className="how-line absolute inset-0 origin-left rounded-full bg-accent" style={reduce ? { transform: 'scaleX(1)' } : undefined} />
          <div className="how-gift absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_0_6px_color-mix(in_oklab,var(--accent)_25%,transparent)]" />
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-5">
          {steps.map((s, i) => {
            const on = reduce || i <= active
            return (
              <motion.div
                key={s.t}
                animate={{ opacity: on ? 1 : 0.35, y: on ? 0 : 10 }}
                transition={{ duration: 0.35 }}
                className={cx('rounded-3xl border p-5 transition-colors', i === active && !reduce ? 'border-accent bg-ground/5' : 'border-ground/15')}
              >
                <s.icon className={cx('size-7', on ? 'text-accent' : 'text-ground/60')} />
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="cipher text-xs opacity-60">0{i + 1}</span>
                  <h3 className="font-display text-xl font-bold">{s.t}</h3>
                </div>
                <p className="mt-1 text-sm opacity-70">{s.d}</p>
              </motion.div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function DedupDemo() {
  const a = ['n7f2…', 'c91a…', 'e04d…', '5b3e…']
  const b = ['77aa…', '5b3e…', '1fc0…']
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <Rise>
        <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Two agencies. One household. Caught blind.</h2>
      </Rise>
      <div className="mt-10 grid items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
        {[{ name: 'Agency A', rows: a, hit: 3 }, null, { name: 'Agency B', rows: b, hit: 1 }].map((col, ci) =>
          col === null ? (
            <motion.div key="mid" initial={{ scale: 0.6, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.9, type: 'spring' }}
              className="mx-auto grid size-20 place-items-center rounded-full bg-accent text-on-accent">
              <ShieldX className="size-8" />
            </motion.div>
          ) : (
            <Rise key={col.name} delay={ci * 0.1}>
              <div className="rounded-3xl border border-line p-5">
                <div className="mb-3 flex items-center gap-2 font-display font-bold"><Building2 className="size-4" />{col.name}</div>
                {col.rows.map((r, i) => (
                  <motion.div
                    key={r + i}
                    className="relative isolate flex items-center gap-2 overflow-hidden rounded-xl px-3 py-2"
                  >
                    {i === col.hit && (
                      <motion.span aria-hidden="true" className="absolute inset-0 -z-10 bg-accent/20" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 0.7, duration: 0.6 }} />
                    )}
                    <Lock className="size-3.5 text-muted" />
                    <span className="cipher text-sm">{r}</span>
                    {i === col.hit && <span className="ml-auto text-xs font-semibold text-accent">match</span>}
                  </motion.div>
                ))}
              </div>
            </Rise>
          ),
        )}
      </div>
      <Rise delay={0.2}>
        <p className="mt-6 text-center text-muted">Neither list is revealed. Only the duplicate is refused.</p>
      </Rise>
    </section>
  )
}

const roles = [
  { k: 'Public', icon: Users },
  { k: 'Donor', icon: HandCoins },
  { k: 'Agency', icon: Building2 },
  { k: 'Auditor', icon: ScanEye },
  { k: 'Recipient', icon: HeartHandshake },
]
const rows: { k: string; v: (0 | 1 | 2)[] }[] = [
  { k: 'Entitlement', v: [0, 0, 1, 1, 0] },
  { k: 'ID hash', v: [0, 0, 0, 0, 0] },
  { k: 'Duplicate flag', v: [0, 0, 1, 1, 0] },
  { k: 'Payout', v: [0, 0, 1, 1, 1] },
  { k: 'Program totals', v: [2, 2, 1, 1, 2] },
  { k: 'Program rules', v: [1, 1, 1, 1, 1] },
]

function Matrix() {
  return (
    <section id="who" className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <Rise>
        <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Who sees what.</h2>
      </Rise>
      <div className="mt-10 overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-y-2">
          <thead>
            <tr>
              <th />
              {roles.map((r) => (
                <th key={r.k} className="pb-2 text-center text-xs font-medium uppercase tracking-wider text-muted">
                  <r.icon className="mx-auto mb-1 size-5 text-ink" />
                  {r.k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <motion.tr key={row.k} initial={{ opacity: 0, x: -12 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: ri * 0.06 }}>
                <td className="rounded-l-2xl bg-panel px-4 py-3 font-medium">{row.k}</td>
                {row.v.map((v, i) => (
                  <td key={i} className={cx('bg-panel py-3 text-center', i === row.v.length - 1 && 'rounded-r-2xl')}>
                    {v === 1 ? <Eye className="mx-auto size-5 text-ok" aria-label="can see" /> : v === 2 ? <BadgeCheck className="mx-auto size-5 text-accent-2" aria-label="after a verified report" /> : <Lock className="mx-auto size-5 text-muted/60" aria-label="sealed" />}
                  </td>
                ))}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><Eye className="size-4 text-ok" />decrypts</span>
        <span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-4 text-accent-2" />after a 5-household report</span>
        <span className="inline-flex items-center gap-1.5"><Lock className="size-4" />sealed</span>
      </div>
    </section>
  )
}

function Stack() {
  const items = [
    { icon: Lock, t: 'Zama FHEVM' },
    { icon: ShieldCheck, t: 'ERC-7984 confidential token' },
    { icon: BadgeCheck, t: 'KMS-signed public decryption' },
    { icon: Fingerprint, t: 'Encrypted equality dedup' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <div className="flex flex-wrap justify-center gap-3">
        {items.map((it, i) => (
          <Rise key={it.t} delay={i * 0.05}>
            <span className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm"><it.icon className="size-4 text-accent-2" />{it.t}</span>
          </Rise>
        ))}
      </div>
    </section>
  )
}

export default function Landing() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <nav className="ml-6 hidden gap-5 text-sm text-muted md:flex">
          <a href="#how" className="hover:text-ink">How</a>
          <a href="#who" className="hover:text-ink">Who sees what</a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link to="/app" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-ground">Open app</Link>
        </div>
      </header>
      <Hero />
      <LiveStrip />
      <Problems />
      <HowItWorks />
      <DedupDemo />
      <Matrix />
      <Readiness />
      <Stack />
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Rise>
          <div className="flex flex-col items-center gap-6 rounded-[2.5rem] bg-panel px-6 py-16 text-center">
            <Mark size={72} />
            <h2 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Aid that protects the people it reaches.</h2>
            <Link to="/app" className="group inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-semibold text-on-accent">
              Try it on BSC testnet <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Rise>
      </section>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-10 text-xs text-muted sm:px-6">
        <span>"When you give, do not let your left hand know what your right hand is doing."</span>
        <span>BNB Privacy Hackathon · Zama track</span>
      </footer>
    </div>
  )
}

import { AnimatePresence, animate, motion, useInView, useReducedMotion } from 'framer-motion'
import { Check, ExternalLink, Eye, Loader2, Lock, Moon, Sun, TriangleAlert } from 'lucide-react'
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useRef, useState } from 'react'
import { cipherGlyph, errMsg, txUrl } from '../lib/format'

export function cx(...c: (string | false | undefined | null)[]) {
  return c.filter(Boolean).join(' ')
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'ghost' | 'accent'; icon?: ReactNode; busy?: boolean }

export function Button({ variant = 'solid', icon, busy, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-[transform,background-color,opacity] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'solid' && 'bg-ink text-ground hover:opacity-90',
        variant === 'accent' && 'bg-accent text-on-accent hover:bg-accent-deep',
        variant === 'ghost' && 'border border-line bg-transparent hover:bg-panel',
        className,
      )}
    >
      {busy ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  )
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-3xl border border-line bg-panel/60 p-5 sm:p-6', className)}>{children}</div>
}

export function Rise({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export function SectionTitle({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="grid size-9 place-items-center rounded-xl bg-ink text-ground">{icon}</span>
      <div>
        <h2 className="font-display text-xl font-bold leading-tight">{title}</h2>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
    </div>
  )
}

export function Field({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted">
        {icon}
        {label}
      </span>
      {children}
    </label>
  )
}

export const inputCls =
  'min-h-11 w-full rounded-xl border border-line bg-ground px-3.5 text-sm outline-none transition focus:border-ink placeholder:text-muted/70'

type ChipTone = 'neutral' | 'ok' | 'warn' | 'accent' | 'sealed'
export function Chip({ tone = 'neutral', icon, children }: { tone?: ChipTone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        tone === 'neutral' && 'bg-panel-2 text-ink',
        tone === 'ok' && 'bg-ok/15 text-ok',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'accent' && 'bg-accent/15 text-accent',
        tone === 'sealed' && 'bg-ink text-ground',
      )}
    >
      {icon}
      {children}
    </span>
  )
}

export function CountUp({ value, format = (n: number) => n.toLocaleString() }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(reduce ? value : 0)
  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setShown(value)
      return
    }
    const c = animate(0, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: setShown })
    return () => c.stop()
  }, [value, inView, reduce])
  return <span ref={ref}>{format(shown)}</span>
}

/** A ciphertext handle that can be revealed in place, if the ACL lets the viewer. */
export function Sealed({
  handle,
  value,
  format,
  label,
}: {
  handle?: string
  value?: bigint | boolean
  format?: (v: bigint) => string
  label?: string
}) {
  const revealed = value !== undefined
  return (
    <span className="inline-flex items-center gap-1.5" title={label}>
      <AnimatePresence mode="wait" initial={false}>
        {revealed ? (
          <motion.span
            key="v"
            initial={{ opacity: 0, filter: 'blur(6px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            className="inline-flex items-center gap-1 font-display font-bold"
          >
            <Eye className="size-3.5 text-accent" />
            {typeof value === 'boolean' ? (value ? 'yes' : 'no') : format ? format(value as bigint) : String(value)}
          </motion.span>
        ) : (
          <motion.span key="c" exit={{ opacity: 0 }} className="cipher inline-flex items-center gap-1 text-muted">
            <Lock className="size-3.5" />
            {cipherGlyph(handle, 8)}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

export type TxState = { status: 'idle' | 'pending' | 'done' | 'error'; hash?: string; error?: string; note?: string }

export function useTx() {
  const [state, setState] = useState<TxState>({ status: 'idle' })
  async function run(fn: (note: (n: string) => void) => Promise<string | void>) {
    setState({ status: 'pending', note: 'Preparing' })
    try {
      const hash = await fn((note) => setState((s) => ({ ...s, note })))
      setState({ status: 'done', hash: hash || undefined })
      return true
    } catch (e) {
      console.error(e)
      setState({ status: 'error', error: errMsg(e) })
      return false
    }
  }
  return { state, run, busy: state.status === 'pending', reset: () => setState({ status: 'idle' }) }
}

export function TxLine({ state, done = 'Done' }: { state: TxState; done?: string }) {
  if (state.status === 'idle') return null
  return (
    <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex min-h-6 items-center gap-2 text-sm">
      {state.status === 'pending' && (
        <>
          <Loader2 className="size-4 animate-spin text-accent" />
          <span className="text-muted">{state.note}</span>
        </>
      )}
      {state.status === 'done' && (
        <>
          <Check className="size-4 shrink-0 text-ok" />
          <span>{done}</span>
          {state.hash && (
            <a className="inline-flex items-center gap-1 text-muted underline-offset-2 hover:underline" href={txUrl(state.hash)} target="_blank" rel="noreferrer">
              tx <ExternalLink className="size-3" />
            </a>
          )}
        </>
      )}
      {state.status === 'error' && (
        <>
          <TriangleAlert className="size-4 shrink-0 text-warn" />
          <span className="text-warn">{state.error}</span>
        </>
      )}
    </motion.div>
  )
}

export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  return (
    <button
      type="button"
      aria-label={dark ? 'Light theme' : 'Dark theme'}
      onClick={() => {
        const next = !dark
        document.documentElement.classList.toggle('dark', next)
        localStorage.setItem('lh-theme', next ? 'dark' : 'light')
        setDark(next)
      }}
      className="grid size-11 place-items-center rounded-full border border-line transition hover:bg-panel"
    >
      {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

export function Empty({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-muted">
      <div className="text-ink/70">{icon}</div>
      <span className="text-sm">{text}</span>
    </div>
  )
}

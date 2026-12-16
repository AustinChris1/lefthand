import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Clock, Globe, KeyRound, Lock, ReceiptText } from 'lucide-react'
import type { ReactNode } from 'react'
import { type Action, receiptFor } from '../lib/receipts'
import { cx } from './ui'

function Col({ icon, label, tone, children }: { icon: ReactNode; label: string; tone: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className={cx('mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider', tone)}>
        {icon}
        {label}
      </div>
      <ul className="space-y-1 text-sm">{children}</ul>
    </div>
  )
}

/** Plain receipt of what an action exposed and sealed. */
export function Receipt({ action, className }: { action: Action; className?: string }) {
  const r = receiptFor(action)
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cx('mt-4 rounded-2xl border border-line bg-ground p-4', className)}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ReceiptText className="size-4 text-accent" />
        <span className="font-display font-bold">{r.title}</span>
        {r.next && (
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted">
            <ArrowRight className="size-3" />
            {r.next}
          </span>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Col icon={<Globe className="size-3.5" />} label="Public" tone="text-muted">
          {r.public.map((x) => <li key={x}>{x}</li>)}
        </Col>
        <Col icon={<Lock className="size-3.5" />} label="Sealed" tone="text-accent">
          {r.sealed.length ? r.sealed.map((x) => <li key={x}>{x}</li>) : <li className="text-muted">Nothing</li>}
        </Col>
        <Col icon={<KeyRound className="size-3.5" />} label="Who can open" tone="text-accent-2">
          {r.canOpen.length ? r.canOpen.map((x) => (
            <li key={x.what}><span className="text-muted">{x.what}:</span> {x.who.join(', ')}</li>
          )) : <li className="text-muted">-</li>}
        </Col>
        <Col icon={<Clock className="size-3.5" />} label="Opens later" tone="text-muted">
          {r.later?.length ? r.later.map((x) => <li key={x}>{x}</li>) : <li className="text-muted">Never</li>}
        </Col>
      </div>
    </motion.div>
  )
}

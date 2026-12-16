import { motion } from 'framer-motion'

/** Cupped Hands: the right hand gives in full, the left is drawn blind, the gift sits between. */
export function Mark({ size = 32, className = '', animate = false }: { size?: number; className?: string; animate?: boolean }) {
  if (!animate) {
    return (
      <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
        <path d="M12 12 H20 V44 H28 V52 H12 Z" fill="none" stroke="currentColor" strokeWidth={4} strokeLinejoin="round" />
        <path d="M54 10 H42 V42 H34 V54 H54 Z" fill="currentColor" />
        <circle cx="32" cy="30" r="6" fill="var(--accent)" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      <motion.path
        d="M12 12 H20 V44 H28 V52 H12 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth={4}
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1] }}
      />
      <motion.path
        d="M54 10 H42 V42 H34 V54 H54 Z"
        fill="currentColor"
        initial={{ opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.5, ease: 'easeOut' }}
      />
      <motion.circle
        cx="32"
        cy="30"
        r="6"
        fill="var(--accent)"
        initial={{ scale: 0, y: -14 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 1.0 }}
        style={{ originX: '32px', originY: '30px' }}
      />
    </svg>
  )
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark size={size} />
      <span className="font-display text-[1.35rem] font-bold leading-none tracking-tight">lefthand</span>
    </span>
  )
}

/** Looping mark for loaders and empty states. */
export function MarkPulse({ size = 40 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M12 12 H20 V44 H28 V52 H12 Z" fill="none" stroke="currentColor" strokeWidth={4} strokeLinejoin="round" opacity={0.5} />
      <path d="M54 10 H42 V42 H34 V54 H54 Z" fill="currentColor" opacity={0.5} />
      <motion.circle
        cx="32"
        cy="30"
        r="6"
        fill="var(--accent)"
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  )
}

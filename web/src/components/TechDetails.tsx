import { ChevronDown, Cpu } from 'lucide-react'

/** Jargon lives here, out of the main flow. */
export function TechDetails({ items }: { items: readonly string[] }) {
  return (
    <details className="group mt-4 rounded-2xl border border-line px-4 py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-muted hover:text-ink">
        <Cpu className="size-4" />
        Technical details
        <ChevronDown className="ml-auto size-4 transition group-open:rotate-180" />
      </summary>
      <ul className="mt-3 space-y-1.5 text-muted">
        {items.map((x) => (
          <li key={x} className="flex gap-2"><span className="text-accent">·</span>{x}</li>
        ))}
      </ul>
    </details>
  )
}

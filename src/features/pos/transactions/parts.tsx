/**
 * Small shared pieces of the POS transaction console (ticket 1013), from the approved prototype's `parts.tsx`. Machine
 * values are isolated (`Ltr`), utilities are logical, colours are tokens.
 */
import type { ReactNode } from 'react'
import Ltr from '@/core/ui/Ltr'
import { deductionText, formatAmount } from './words'

/** A money amount in its currency's decimals, isolated; `neg` prints a deduction with one minus sign whatever the sign of
 *  `v` (the mirror stores discounts negative). */
export function Amount({ v, currency, strong, neg }: { v: number; currency: string; strong?: boolean; neg?: boolean }) {
  return (
    <span className={(strong ? 'font-semibold ' : '') + 'tabular-nums'}>
      <Ltr>
        {neg ? deductionText(v, currency) : formatAmount(v, currency)}
      </Ltr>
    </span>
  )
}

export function Mono({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={'font-mono text-[0.8125rem] ' + className}>
      <Ltr>{children}</Ltr>
    </span>
  )
}

export function Card({ title, aside, children, className = '' }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-3 ' + className}>
      {(title || aside) && (
        <div className="flex items-center justify-between gap-2">
          {title && <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}

/** A definition list laid out in columns; a row whose value is absent is left out. */
export function Facts({ rows, cols = 2 }: { rows: [label: string, value: ReactNode][]; cols?: 1 | 2 | 3 | 4 }) {
  const grid = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }[cols]
  return (
    <dl className={`grid ${grid} gap-x-4 gap-y-1.5 text-[0.8125rem]`}>
      {rows
        .filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false)
        .map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-col">
            <dt className="text-[11px] text-muted-foreground">{k}</dt>
            <dd className="min-w-0 truncate">{v}</dd>
          </div>
        ))}
    </dl>
  )
}

export function Th({ children, end }: { children?: ReactNode; end?: boolean }) {
  return <th className={'border-b border-border px-2 py-1 text-[11px] font-medium text-muted-foreground ' + (end ? 'text-end' : 'text-start')}>{children}</th>
}

export function Td({ children, end, className = '' }: { children?: ReactNode; end?: boolean; className?: string }) {
  return <td className={'border-b border-border/40 px-2 py-1 align-top ' + (end ? 'text-end ' : '') + className}>{children}</td>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">{children}</p>
}

/** A local wall-clock stamp as `yyyy-MM-dd HH:mm:ss` (the mirror's values are local; `no-utc-time`). */
export const stamp = (iso: string | null | undefined) => (iso ? iso.replace('T', ' ').slice(0, 19) : '')

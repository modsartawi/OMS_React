import type { ReactNode } from 'react'
import Ltr from '@/core/ui/Ltr'

/**
 * A titled list of facts, shared by the order's sections and the revealed patient (oms 1071, 1073), so each label and
 * value is isolated the same way wherever the order is shown.
 */
export function Facts({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">{children}</dl>
    </div>
  )
}

/**
 * One fact, its label isolated: `value` is a machine value (isolated LTR), `free` is free text (isolated, its own
 * direction), `children` a value the caller isolates itself (a pair with a link). Nothing to show, no row.
 */
export function Fact({
  label,
  value,
  free,
  children,
  data,
}: {
  label: string
  value?: string
  free?: string
  children?: ReactNode
  data?: Record<`data-${string}`, string>
}) {
  if (!children && !(value ?? free)) return null
  return (
    <>
      <dt className="text-muted-foreground">
        <bdi>{label}</bdi>
      </dt>
      <dd {...data}>{children ?? (value !== undefined ? <Ltr>{value}</Ltr> : <bdi>{free}</bdi>)}</dd>
    </>
  )
}

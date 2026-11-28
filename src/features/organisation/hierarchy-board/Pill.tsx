import type { HTMLAttributes, ReactNode } from 'react'

/** The board's visual roles (prototype 4408 → tokens): deputy, vacant, left, planned, neutral. */
export type PillTone = 'ok' | 'warn' | 'bad' | 'post' | 'mute' | 'primary'

const TONE: Record<PillTone, string> = {
  ok: 'border-success-border bg-success-050 text-success-800',
  warn: 'border-attention-border bg-attention-050 text-attention-800',
  bad: 'border-danger-border bg-danger-050 text-danger-800',
  post: 'border-post-border bg-post-050 text-post-800',
  mute: 'border-border bg-muted text-muted-foreground',
  primary: 'border-primary-border bg-primary-050 text-primary-800',
}

/** A small pill on a pale tint. `dashed` marks a planned state. The caller isolates its data values. */
export default function Pill({
  tone,
  dashed = false,
  children,
  ...rest
}: { tone: PillTone; dashed?: boolean; children: ReactNode } & Omit<HTMLAttributes<HTMLSpanElement>, 'className'>) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[11px] leading-4 font-medium whitespace-nowrap ${dashed ? 'border-dashed' : ''} ${TONE[tone]}`}
      {...rest}
    >
      {children}
    </span>
  )
}

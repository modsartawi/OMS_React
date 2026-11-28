import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Ltr from '@/core/ui/Ltr'
import { formatRange, fsi } from '@/core/util/bidi'
import { formatDay } from '@/core/util/date-format'
import type { DayText } from './awaiting'
import { proposalRefusal } from './proposal-refusals'
import { waitingFor } from './waiting-for'
import { OPEN_END, type DutyStepView } from './wire'

/**
 * Small renderers the proposal screens share (oms 1004): a roster's dates, a day's hours, the "waiting for …" line, the
 * kind pill and a refusal's words. Thin: the rules live in the pure modules beside them.
 */

const KIND_PILL: Record<string, string> = {
  NORMAL: 'border-border bg-muted text-muted-foreground',
  PERIOD: 'border-success-border bg-success-050 text-success-800',
  TEMPORARY: 'border-attention-border bg-attention-050 text-attention-800',
}

export function KindPill({ kind, dashed = false }: { kind: string; dashed?: boolean }) {
  const { t } = useTranslation('store-duty')
  const look = dashed ? 'border-dashed border-post-border bg-post-050 text-post-800' : (KIND_PILL[kind] ?? KIND_PILL.NORMAL)
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${look}`} data-kind={kind}>
      {t(`propose.kind.${kind}`, { defaultValue: kind })}
    </span>
  )
}

export function Pill({ children, tone }: { children: ReactNode; tone: 'post' | 'attention' | 'danger' }) {
  const look = {
    post: 'border-post-border bg-post-050 text-post-800',
    attention: 'border-attention-border bg-attention-050 text-attention-800',
    danger: 'border-danger-border bg-danger-050 text-danger-800',
  }[tone]
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] ${look}`}>{children}</span>
}

/** A roster's dates: one isolated range, or "from <date>" for an open end. */
export function Dates({ from, to }: { from: string; to: string }) {
  const { t } = useTranslation('store-duty')
  if (to.startsWith(OPEN_END) || to === '') return <>{t('propose.fromOnly', { from: fsi(formatDay(from)) })}</>
  return <Ltr>{formatRange(formatDay(from), formatDay(to))}</Ltr>
}

/** A day's hours: "closed", "24 hours", or the stretches as one isolated string. */
export function DayHours({ text }: { text: DayText }) {
  const { t } = useTranslation('store-duty')
  if (text.kind === 'closed') return <>{t('awaiting.closed')}</>
  if (text.kind === 'open24') return <>{t('awaiting.open24')}</>
  return <Ltr>{text.stretches.map((s) => formatRange(s.open, s.nextDay ? `${s.close}+1` : s.close)).join(', ')}</Ltr>
}

/** "waiting for <name>, <level> <position>" in the UI language, built from the step's fields. */
export function WaitingForLine({ step }: { step: DutyStepView }) {
  const { t, i18n } = useTranslation('store-duty')
  const w = waitingFor(step, i18n.language)
  return (
    <span data-waiting-for="">
      {w.nobody
        ? t('propose.waitingForNobody', { level: fsi(w.level) })
        : t('propose.waitingFor', { name: fsi(w.name), level: fsi(w.level), position: fsi(w.position) })}
    </span>
  )
}

/** A proposal door's refusal in words: this side's for a known code, else the server's text, else the fallback. */
export function useRefusalText(): (err: unknown) => string {
  const { t } = useTranslation('store-duty')
  return (err) => {
    const r = proposalRefusal(err)
    return r.labelKey ? t(r.labelKey) : r.message || t('propose.refusal.fallback')
  }
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ShieldAlert } from 'lucide-react'
import Chip from '@/core/ui/Chip'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { AUDIT_FILTERS, filterEvents, hourOn, hourStrip, type AuditFilter } from './timeline'
import type { ConsoleAnswer } from './wire'
import { Mono } from './parts'

const LABEL_EVERY = 3
const pad = (h: number) => String(h).padStart(2, '0')
/** An action code as words: `RECEIPT_REPRINT` → `Receipt reprint`. The code itself stays the till's (its tooltip). */
const actionLabel = (action: string) => action.toLowerCase().replace(/_/g, ' ').replace(/^./, (ch) => ch.toUpperCase())

/**
 * The till's audit timeline (ticket 1014; BackOffice spec 4695, door 4698 `audit[]`; the prototype's `AuditTimeline`):
 * pinned as layout B's end column from 1280 px (`pinned`), the **Audit** tab below (`./layout`) — one component, both
 * homes.
 *
 * - A 24-hour strip of the transaction's day, events per hour (the sync console's `HourStrip` look): a failure reddens its
 *   hour, a supervisor outlines it. Clicking an hour scrolls the list to its first event (clearing a filter that hides it).
 * - Filter chips by kind (`./timeline`): All, lifecycle, lines, pricing, customer, money, receipt, supervisor; a chip with
 *   no event is not drawn.
 * - The events in `SequenceNumber` order: time, action, operator, supervisor, line, reason, before → after, success or
 *   fail, the OTP mobile (as served — the till masks it).
 */
export default function AuditTimeline({ c, pinned }: { c: ConsoleAnswer; pinned?: boolean }) {
  const { t } = useTranslation('pos-transactions')
  const [filter, setFilter] = useState<AuditFilter>('all')
  const [hour, setHour] = useState<number | null>(null)
  const [pending, setPending] = useState<number | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const day = c.header.openedAt.slice(0, 10)
  const strip = useMemo(() => hourStrip(c.audit, day), [c.audit, day])
  const rows = filterEvents(c.audit, filter)

  // Scroll after the render that shows the hour's first event (a filter may have been cleared to show it).
  useEffect(() => {
    if (pending === null) return
    const box = list.current
    const target = box?.querySelector<HTMLElement>(`[data-audit-hour="${pending}"]`)
    if (box && target) {
      if (pinned) box.scrollTop = target.offsetTop - box.offsetTop
      else target.scrollIntoView({ block: 'nearest' })
    }
    setPending(null)
  }, [pending, pinned, filter])

  const goToHour = (h: number) => {
    setHour(h)
    if (!filterEvents(c.audit, filter).some((e) => hourOn(e.timestamp, day) === h)) setFilter('all')
    setPending(h)
  }

  if (c.audit.length === 0)
    return (
      <p className="text-xs text-muted-foreground" data-audit="empty">
        {t('audit.empty')}
      </p>
    )

  // The first visible event of each hour carries the hour, for the strip to scroll to.
  const firstOfHour = new Map<string, number>()
  const seen = new Set<number>()
  for (const e of rows) {
    const h = hourOn(e.timestamp, day)
    if (h !== null && !seen.has(h)) {
      seen.add(h)
      firstOfHour.set(e.eventId, h)
    }
  }

  return (
    <div className={'flex min-w-0 flex-col gap-3 ' + (pinned ? 'min-h-0 flex-1' : '')} data-audit={pinned ? 'pinned' : 'tab'}>
      <div className="flex flex-col gap-1" data-audit-strip="">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[11px] text-muted-foreground">
          <span>{t('audit.strip', { day })}</span>
          {strip.later > 0 && <span>{t('audit.later', { n: strip.later })}</span>}
        </div>
        <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[2px]">
          {strip.hours.map((cell, h) => {
            const tone = cell.failed ? 'bg-danger' : cell.n === 0 ? 'bg-muted/60' : cell.n <= 2 ? 'bg-primary/30' : cell.n <= 6 ? 'bg-primary/60' : 'bg-primary'
            const label =
              t('audit.hour', { hour: `${pad(h)}:00`, n: cell.n }) + (cell.failed ? ` · ${t('audit.hourFailed')}` : '') + (cell.supervisor ? ` · ${t('audit.hourSupervisor')}` : '')
            return (
              <button
                key={h}
                type="button"
                disabled={cell.n === 0}
                onClick={() => goToHour(h)}
                title={label}
                aria-label={label}
                aria-pressed={hour === h}
                data-hour={h}
                data-hour-count={cell.n}
                className={'h-6 min-w-0 rounded-sm ' + tone + (hour === h ? ' ring-2 ring-foreground' : '') + (cell.supervisor ? ' outline outline-1 outline-attention' : '')}
              />
            )
          })}
          {strip.hours.map((_, h) => (
            <span key={`l${h}`} className="text-center font-mono text-[9.5px] text-muted-foreground">
              {h % LABEL_EVERY === 0 ? <Ltr>{pad(h)}</Ltr> : ''}
            </span>
          ))}
        </div>
      </div>

      <div role="group" aria-label={t('audit.filterLabel')} className="flex flex-wrap gap-1">
        {AUDIT_FILTERS.map((f) => {
          const n = filterEvents(c.audit, f).length
          if (n === 0 && f !== 'all') return null
          return (
            <Chip key={f} on={filter === f} onClick={() => setFilter(f)} data-audit-filter={f}>
              {t(`audit.filter.${f}`)} <Ltr>{n}</Ltr>
            </Chip>
          )
        })}
      </div>

      <ol ref={list} className={'relative flex flex-col ' + (pinned ? 'min-h-0 flex-1 overflow-y-auto pe-1' : '')} data-audit-events={rows.length}>
        {rows.map((e) => {
          const h = hourOn(e.timestamp, day)
          return (
            <li
              key={e.eventId}
              className={'relative flex gap-3 border-s-2 border-border ps-4 pb-3 last:pb-0 ' + (hour !== null && h === hour ? 'bg-primary-050' : '')}
              data-audit-event={e.action}
              data-audit-hour={firstOfHour.get(e.eventId)}
            >
              <span
                className={
                  'absolute -start-[7px] top-1 flex h-3 w-3 items-center justify-center rounded-full border-2 ' +
                  (!e.success ? 'border-danger bg-danger' : e.supervisorId ? 'border-attention bg-attention' : 'border-primary bg-card')
                }
                aria-hidden
              />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-[0.8125rem]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Mono className="text-muted-foreground">{h !== null ? e.timestamp.slice(11, 19) : e.timestamp.replace('T', ' ').slice(0, 16)}</Mono>
                  <span className="font-medium" title={e.action}>
                    {actionLabel(e.action)}
                  </span>
                  {e.success ? <Check className="h-3.5 w-3.5 text-success" aria-label={t('audit.succeeded')} /> : <StatusBadge sev="bad">{t('audit.failed')}</StatusBadge>}
                  {e.lineNumber !== null && <StatusBadge sev="mute">{t('audit.line', { n: e.lineNumber })}</StatusBadge>}
                  {e.reasonCode && <StatusBadge sev="mute">{e.reasonCode}</StatusBadge>}
                </div>
                <div className="text-xs text-muted-foreground">
                  <bdi>{e.operatorName || e.operatorId}</bdi> · {t('audit.register', { register: e.registerId })} · <Ltr>{`#${e.sequenceNumber}`}</Ltr>
                </div>
                {e.supervisorId && (
                  <div className="flex items-center gap-1 text-xs text-attention-800">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden /> {t('audit.supervisor')} <bdi>{e.supervisorName || e.supervisorId}</bdi>
                  </div>
                )}
                {(e.beforeValue || e.afterValue) && (
                  <div className="text-xs break-words">
                    <Mono>{e.beforeValue ? `${e.beforeValue} → ${e.afterValue ?? ''}` : e.afterValue}</Mono>
                  </div>
                )}
                {e.details && (
                  <div className="text-xs text-muted-foreground">
                    <bdi>{e.details}</bdi>
                  </div>
                )}
                {e.otpMobile && (
                  <div className="text-xs text-muted-foreground">
                    {t('audit.otp')} <Mono>{e.otpMobile}</Mono>
                  </div>
                )}
              </div>
            </li>
          )
        })}
        {rows.length === 0 && <li className="text-sm text-muted-foreground">{t('audit.none')}</li>}
      </ol>
    </div>
  )
}

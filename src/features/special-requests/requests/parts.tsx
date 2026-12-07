import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '@/core/api'
import type { SrAccess, SrLine, SrRequest } from '@/core/models/special-requests'
import { useSrLang } from '@/core/special-requests/lang'
import { dayOf, lineWords, shownMobile } from '@/core/special-requests/requests'
import type { Severity } from '@/core/ui/severity'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { SR_KEYS, srApi } from './api'
import { refusalOf } from './form'

export const NS = 'special-requests'

/** The page's language and translator (`?lang=`), fixed to this namespace. */
export const useSr = () => useSrLang(NS)

/** The reader's access answer; a 404 means the server's switch is off. */
export function useSrAccess() {
  const access = useQuery({ queryKey: SR_KEYS.access, queryFn: srApi.reach, retry: false, staleTime: 60_000 })
  const off = access.error instanceof ApiError && access.error.statusCode === 404
  return { access, off }
}

/**
 * The page's root in its language: `dir` and `lang` on it, the language switch on top. The app's chrome stays English.
 * Width: never more than the screen; everything inside wraps (a store's small screen, no sideways scroll).
 */
export function SrFrame({ children }: { children: ReactNode }) {
  const { lang, dir, t, setLang } = useSr()
  return (
    <div dir={dir} lang={lang} className="flex w-full min-w-0 max-w-5xl flex-col gap-3" data-sr-page="">
      <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label={t('lang.label')}>
        {(['en', 'ar'] as const).map((option) => (
          <Chip key={option} on={lang === option} onClick={() => setLang(option)} lang={option} data-sr-lang={option}>
            {t(`lang.${option}`)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  )
}

/** "Switched off on this server" (Access answered 404). */
export function SrOff() {
  const { t } = useSr()
  return (
    <p className="rounded-md border border-border p-2.5 text-sm" data-sr-off="">
      {t('off')}
    </p>
  )
}

/** The request's state as a badge: an arrived request says "call the customer". */
export function RequestBadge({ request }: { request: Pick<SrRequest, 'state' | 'arrived'> }) {
  const { t } = useSr()
  const known = ['Insurance', 'WaitingForStore', 'Supply', 'Closed'].includes(request.state)
  const key = request.arrived ? 'arrived' : known ? request.state : 'unknown'
  const sev: Severity = request.arrived ? 'warn' : request.state === 'Supply' ? 'go' : request.state === 'Closed' ? 'mute' : known ? 'warn' : 'mute'
  return (
    <span data-sr-state={key}>
      <StatusBadge sev={sev}>{t(`state.${key}`)}</StatusBadge>
    </span>
  )
}

/** The customer: the name as free text, the mobile as a machine value — masked when the reader is outside the store. */
export function Customer({ request, access }: { request: SrRequest; access: SrAccess | undefined }) {
  const { t } = useSr()
  const mobile = shownMobile(request, access)
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <bdi className="break-words font-medium">{request.customerName}</bdi>
      <span className="text-muted-foreground" data-sr-mobile="">
        <Ltr>{mobile.text}</Ltr>
      </span>
      {mobile.masked && (
        <span className="text-xs text-muted-foreground" data-sr-masked="">
          {t('request.masked')}
        </span>
      )}
    </span>
  )
}

/** One line's item: `code · description` (a described line: its words, and that it is not in the master). */
export function LineItem({ line }: { line: SrLine }) {
  const { t } = useSr()
  if (!line.item)
    return (
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <bdi className="break-words">{line.description}</bdi>
        <span className="text-xs text-muted-foreground">{t('line.described')}</span>
      </span>
    )
  return (
    <span className="min-w-0 break-words">
      <Ltr>{line.item}</Ltr> <bdi>{line.description}</bdi>
    </span>
  )
}

/** One line's state in words, with its day; a reduced approval says how many; a refused line its reason. */
export function LineState({ line, request }: { line: SrLine; request: Pick<SrRequest, 'state'> }) {
  const { t } = useSr()
  const w = lineWords(line, request)
  const reasonWords = w.reason && t(`reason.${w.reason}`, { defaultValue: '' })
  return (
    <span className="flex min-w-0 flex-col gap-0.5" data-sr-line-state={w.key}>
      <span>
        <StatusBadge sev={w.sev}>{t(`line.${w.key}`, { date: fsi(w.date), receipt: fsi(w.receipt) })}</StatusBadge>
      </span>
      {w.reduced && <span className="text-xs">{t('line.reduced', { approved: fsi(String(w.approved)), qty: fsi(String(w.qty)) })}</span>}
      {(w.key === 'refused' || w.key === 'waitingStock' || w.key === 'expected') && (w.text || reasonWords) && (
        <span className="break-words text-xs text-muted-foreground" data-sr-reason="">
          {t('line.because')} {w.text ? <bdi>{w.text}</bdi> : reasonWords}
        </span>
      )}
    </span>
  )
}

/** A door's refusal, in the server's words; a receipt not at the back office yet adds "try again shortly". */
export function RefusalBanner({ error, titleKey }: { error: unknown; titleKey: string }) {
  const { t } = useSr()
  const r = refusalOf(error, t('failed'))
  return (
    <ErrorBanner className="p-2.5" title={t(titleKey)} message={r.message}>
      {r.retryLater && <p data-sr-retry-later="">{t('handOver.retryLater')}</p>}
    </ErrorBanner>
  )
}

/** A store as `code · name`, isolated whole. */
export const StorePair = ({ request }: { request: Pick<SrRequest, 'store' | 'storeName'> }) => (
  <Ltr>{request.storeName ? formatPair(request.store, request.storeName) : request.store}</Ltr>
)

/** A server stamp's day, isolated. */
export const Day = ({ stamp }: { stamp: string }) => <Ltr>{dayOf(stamp)}</Ltr>

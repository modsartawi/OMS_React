import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import { dirOf, langOf } from '@/core/command-center-routes'
import { formatMoneyIn } from '@/core/money'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { IC_KEYS, icApi } from './api'
import { ageOf, dayOf, stateSeverity, waitWords, type IcLang } from './rules'
import { IC_STATES, type IcRequest } from './wire'

export const NS = 'insurance-cancellation'

/**
 * The page's language (spec 4960 "Arabic and English, right to left"), as special requests do it (oms 1047): page-only, in
 * the URL (`?lang=en|ar`) so a link and Back keep it; the words come from a translator fixed to it and the page root carries
 * `dir`. The app's chrome stays English.
 */
export function useIc() {
  const [params, setParams] = useSearchParams()
  const lang: IcLang = langOf(params.get('lang'))
  const { t } = useTranslation(NS, { lng: lang })
  const setLang = (option: IcLang) => {
    if (option === lang) return
    const next = new URLSearchParams(params)
    next.set('lang', option)
    setParams(next, { replace: true })
  }
  return { lang, dir: dirOf(lang), t, setLang }
}

/** The reader's access answer (their stores); a 404 means the server's switch is off. */
export function useIcAccess() {
  const access = useQuery({ queryKey: IC_KEYS.access, queryFn: icApi.reach, retry: false, staleTime: 60_000 })
  const off = access.error instanceof ApiError && access.error.statusCode === 404
  return { access, off }
}

/**
 * The page's root in its language: `dir` and `lang` on it, the language switch on top. Never wider than the screen and
 * everything inside wraps: a till's 1024-px screen never scrolls sideways.
 */
export function IcFrame({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { lang, dir, t, setLang } = useIc()
  return (
    <div dir={dir} lang={lang} className={'flex w-full min-w-0 flex-col gap-3 ' + (wide ? 'max-w-7xl' : 'max-w-5xl')} data-ic-page="">
      <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label={t('lang.label')}>
        {(['en', 'ar'] as const).map((option) => (
          <Chip key={option} on={lang === option} onClick={() => setLang(option)} lang={option} data-ic-lang={option}>
            {t(`lang.${option}`)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  )
}

/** "Switched off on this server" (a door answered 404). */
export function IcOff() {
  const { t } = useIc()
  return (
    <p className="rounded-md border border-border p-2.5 text-sm" data-ic-off="">
      {t('off')}
    </p>
  )
}

export function Loading() {
  const { t } = useIc()
  return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />
}

/** A read that failed: the server's words under the page's title. */
export function Failed({ error }: { error: unknown }) {
  const { t } = useIc()
  return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(error, t('failed'))} />
}

/** A door's refusal, in the server's words (an invoice not insurance, one already waiting, a reason retired …). */
export function Refusal({ error, titleKey }: { error: unknown; titleKey: string }) {
  const { t } = useIc()
  return <ErrorBanner className="p-2.5" title={t(titleKey)} message={apiErrorMessage(error, t('failed'))} />
}

const KNOWN_STATES: readonly string[] = IC_STATES

/** The request's state in words. */
export function StateBadge({ state }: { state: string }) {
  const { t } = useIc()
  const key = KNOWN_STATES.includes(state) ? state : 'unknown'
  return (
    <span data-ic-state={key}>
      <StatusBadge sev={stateSeverity(state)}>{t(`state.${key}`)}</StatusBadge>
    </span>
  )
}

/** A waiting request's due day, and OVERDUE said in words (the colour only repeats it); nothing once answered. */
export function WaitBadge({ request }: { request: Pick<IcRequest, 'state' | 'overdue' | 'dueTime'> }) {
  const { t } = useIc()
  const w = waitWords(request)
  if (!w) return null
  return (
    <span data-ic-wait={w.key}>
      <StatusBadge sev={w.sev}>{t(`wait.${w.key}`, { date: fsi(w.due) })}</StatusBadge>
    </span>
  )
}

/** Whole hours in words: "2 d 5 h" (waiting so far, or until the answer). */
export function Age({ hours }: { hours: number }) {
  const { t } = useIc()
  const a = ageOf(hours)
  return <>{a.days > 0 ? t('age.days', { days: fsi(String(a.days)), hours: fsi(String(a.hours)) }) : t('age.hours', { hours: fsi(String(a.hours)) })}</>
}

/** A money figure in its currency, isolated whole. */
export const Money = ({ value, currency }: { value: number; currency: string }) => <Ltr>{`${formatMoneyIn(value, currency)} ${currency}`.trim()}</Ltr>

/** The claim on the payer (the insurance share) with the invoice's total beside it (4961 O5, 4962 O1). */
export function Amounts({ r }: { r: Pick<IcRequest, 'insuranceShare' | 'amount' | 'currency'> }) {
  const { t } = useIc()
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm" data-ic-amounts="">
      <span>
        <span className="text-xs text-muted-foreground">{t('request.insuranceShare')} </span>
        <span className="font-medium">
          <Money value={r.insuranceShare} currency={r.currency} />
        </span>
      </span>
      <span className="text-xs text-muted-foreground">
        {t('request.total')} <Money value={r.amount} currency={r.currency} />
      </span>
    </span>
  )
}

/** A server stamp's day, isolated. */
export const Day = ({ stamp }: { stamp: string }) => <Ltr>{dayOf(stamp)}</Ltr>

/** The payer as `code · name` words (the name is free text). */
export function Payer({ code, name }: { code: string; name: string }) {
  return (
    <span className="min-w-0 break-words">
      {name ? <bdi>{name}</bdi> : <Ltr>{code}</Ltr>}
      {name && code && (
        <span className="ms-1 text-xs text-muted-foreground">
          <Ltr>{code}</Ltr>
        </span>
      )}
    </span>
  )
}

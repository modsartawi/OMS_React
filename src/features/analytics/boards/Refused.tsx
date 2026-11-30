import { Trans, useTranslation } from 'react-i18next'
import { Lock, SearchX, ShieldAlert } from 'lucide-react'
import { apiErrorData } from '@/core/api'
import type { AnalyticsNotShared } from '@/core/models/analytics'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { AREA_NOT_FOR_YOU, NOTHING_TO_SHOW, reachRefusalWords } from './reach'
import { NothingToShow } from './ReachBand'
import { analyticsRefusal, refusalWords, type AnalyticsRefusal } from './wire'

/**
 * A refusal of an analytics item or query (767; shared by the view and board pages since 771):
 * `ANALYTICS-404` is the not-found state and `-401` the no-access state, titled for what was asked
 * (`what`); any other code is the server's own words.
 */
export default function Refused({ err, fallbackKey, what = 'view' }: { err: unknown; fallbackKey: string; what?: 'view' | 'board' | 'report' }) {
  const { t, i18n } = useTranslation('boards')
  const refusal = analyticsRefusal(err, t(fallbackKey))
  const words = refusalWords(refusal, t, i18n.language)
  if (refusal.code === 'ANALYTICS-413') return <NotShared err={err} what={what} />
  // Spec 4457: a reader restricted to their stores, with none today.
  if (refusal.code === NOTHING_TO_SHOW) return <NothingToShow words={reachRefusalWords(err)} />
  // Spec 4457: an area (or a measure) not available to a restricted reader is a placeholder in the panel's place, not
  // a failure: the rest of the board renders.
  if (refusal.code === AREA_NOT_FOR_YOU)
    return (
      <p className="flex items-start gap-1.5 text-sm text-muted-foreground" data-analytics-state="not-available-to-you">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        <bdi>{words}</bdi>
      </p>
    )
  if (refusal.code === 'ANALYTICS-404' || refusal.code === 'ANALYTICS-401') {
    const notFound = refusal.code === 'ANALYTICS-404'
    const Icon = notFound ? SearchX : ShieldAlert
    return (
      <div
        className="mx-auto mt-10 max-w-md rounded-lg border border-border/60 bg-card p-6 text-center"
        role="alert"
        data-analytics-state={notFound ? 'not-found' : 'no-access'}
      >
        <Icon className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden />
        <div className="text-base font-semibold tracking-tight">{t(notFound ? `${what}.notFoundTitle` : `${what}.noAccessTitle`)}</div>
        <p className="mt-2 text-sm text-muted-foreground">
          <bdi>{words}</bdi>
        </p>
      </div>
    )
  }
  return <ErrorBanner title={t(fallbackKey)} message={words} />
}

/**
 * A refusal's words in a JSX sink, isolated as free text (`<bdi>`, `.claude/rules/bidi.md`): a server message
 * in English keeps its punctuation at its end under RTL. A string-only sink takes `refusalWords` from `./wire`.
 */
export function RefusalText({ refusal }: { refusal: AnalyticsRefusal }) {
  const { t, i18n } = useTranslation('boards')
  return <bdi>{refusalWords(refusal, t, i18n.language)}</bdi>
}

/**
 * 826 (spec 819 §C): `ANALYTICS-413`, a link to an item outside the caller's audience — "not shared with you",
 * naming the owner to ask (from the refusal's `data`, ⚠ proposed `{ owner, ownerName? }`), and nothing of the
 * item: no title, no data. A name is free text (`<bdi>`), a user id a machine value (`Ltr`).
 */
function NotShared({ err, what }: { err: unknown; what: 'view' | 'board' | 'report' }) {
  const { t } = useTranslation('boards')
  const raw = apiErrorData(err)
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<AnalyticsNotShared>
  const owner = typeof data.owner === 'string' ? data.owner : ''
  const name = typeof data.ownerName === 'string' ? data.ownerName : ''
  return (
    <div
      className="mx-auto mt-10 max-w-md rounded-lg border border-border/60 bg-card p-6 text-center"
      role="alert"
      data-analytics-state="not-shared"
      data-analytics-owner={owner || undefined}
    >
      <Lock className="mx-auto mb-2 h-6 w-6 text-muted-foreground" aria-hidden />
      <div className="text-base font-semibold tracking-tight">{t(`${what}.notSharedTitle`)}</div>
      <p className="mt-2 text-sm text-muted-foreground" data-analytics-not-shared-owner>
        {name && owner ? (
          <Trans t={t} i18nKey="notShared.askNamed" values={{ name, owner }} components={{ name: <bdi />, owner: <Ltr /> }} />
        ) : owner || name ? (
          name ? (
            <Trans t={t} i18nKey="notShared.askName" values={{ name }} components={{ name: <bdi /> }} />
          ) : (
            <Trans t={t} i18nKey="notShared.ask" values={{ owner }} components={{ owner: <Ltr /> }} />
          )
        ) : (
          t('notShared.askNobody')
        )}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        <Ltr>ANALYTICS-413</Ltr>
      </p>
    </div>
  )
}

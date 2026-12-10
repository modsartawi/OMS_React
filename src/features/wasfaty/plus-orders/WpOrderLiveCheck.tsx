import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { CircleHelp, CircleSlash, CloudOff, Loader2, RadioTower, TriangleAlert } from 'lucide-react'
import { apiErrorCode } from '@/core/api'
import { WP_LIVE_CHECK_ERRORS, type WpLiveCheck } from '@/core/models/wasfaty-plus-order-activity'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatDateTime } from '@/core/util/date-format'
import { wpOrderErrorMessage, wpOrderLiveCheckQuery } from './api'

const NS = 'wasfaty-plus-orders'

/**
 * The order's last live check, shared by the panel and the marks it puts on the order (its status in the header, each
 * line). Never asked by itself: Wasfaty+ is asked only when the agent presses the button (`wpOrderLiveCheckQuery`).
 */
export function useWpLiveCheck(orderId: string) {
  return useQuery(wpOrderLiveCheckQuery(orderId))
}

/** The answer the page shows: none while the last ask failed. A recheck that failed keeps the cache's last data beside
 *  its error, and that old answer must not mark the order any more than it fills the panel. */
export const shownLiveCheck = (check: { data?: WpLiveCheck; error: unknown }): WpLiveCheck | undefined => (check.error ? undefined : check.data)

/** The live check as the order's marks read it: a shown answer (`shownLiveCheck`) in which Wasfaty+ answered — only an
 *  answer compares, so only an answer marks the order's status and lines. */
export function useWpLiveCheckMarks(orderId: string): WpLiveCheck | undefined {
  const answer = shownLiveCheck(useWpLiveCheck(orderId))
  return answer?.outcome === 'Answered' ? answer : undefined
}

/**
 * "Check with Wasfaty+ now" (oms 1072; BackOffice 5051 `POST WasfatyWeb/WpOrders/LiveCheck`): their order and
 * authorization status beside ours, every mismatch as the SERVER computed it. "Wasfaty+ did not answer" (a timeout, an
 * error status, a refused login) and "Wasfaty+ has no such order" are two different answers of a successful call — never
 * merged, and neither is an error; the refusals (`WPO-00001`, `WPO-05101`) are.
 */
export default function WpOrderLiveCheck({ orderId }: { orderId: string }) {
  const { t } = useTranslation(NS)
  const check = useWpLiveCheck(orderId)
  const answer = shownLiveCheck(check)
  return (
    <div className="rounded-md border border-border/60 p-3 lg:col-span-3" data-section="live-check">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('liveCheck.title')}</h3>
          <p className="text-xs text-muted-foreground">{t('liveCheck.hint')}</p>
        </div>
        <Button variant="secondary" onClick={() => void check.refetch()} disabled={check.isFetching} data-live-check-run>
          {check.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RadioTower className="h-3.5 w-3.5" aria-hidden />}
          {t(check.data ? 'liveCheck.recheck' : 'liveCheck.check')}
        </Button>
      </div>
      {check.isFetching && (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          {t('liveCheck.checking')}
        </p>
      )}
      {check.error && !check.isFetching && (
        <div className="mt-2" data-live-outcome="refused">
          <ErrorBanner
            title={t('liveCheck.failedTitle')}
            message={
              apiErrorCode(check.error) === WP_LIVE_CHECK_ERRORS.noOrderNo
                ? t('liveCheck.noOrderNo')
                : wpOrderErrorMessage(check.error, t('liveCheck.notFound'), t('liveCheck.failedFallback'))
            }
            className="p-3"
          />
        </div>
      )}
      {answer && <Answer check={answer} />}
    </div>
  )
}

function Answer({ check }: { check: WpLiveCheck }) {
  const { t } = useTranslation(NS)
  const checkedAt = formatDateTime(check.checkedAt)
  return (
    <div className="mt-3 space-y-3 text-xs" data-live-outcome={check.outcome}>
      {checkedAt && (
        <p className="text-muted-foreground">
          {t('liveCheck.checkedAt')} <Ltr>{checkedAt}</Ltr>
        </p>
      )}
      {check.outcome === 'DidNotAnswer' ? (
        <Notice icon={<CloudOff className="h-4 w-4 shrink-0" aria-hidden />} title={t('liveCheck.didNotAnswer')} hint={t('liveCheck.didNotAnswerHint')}>
          {check.didNotAnswerReason && (
            <p data-live-reason>
              {t('liveCheck.why')} <bdi>{check.didNotAnswerReason}</bdi>
            </p>
          )}
        </Notice>
      ) : check.outcome === 'NoSuchOrder' ? (
        <Notice icon={<CircleSlash className="h-4 w-4 shrink-0" aria-hidden />} title={t('liveCheck.noSuchOrder')} hint={t('liveCheck.noSuchOrderHint')} />
      ) : check.outcome === 'Answered' ? (
        <Compared check={check} />
      ) : check.outcome === 'NotAsked' ? (
        <Notice icon={<CloudOff className="h-4 w-4 shrink-0" aria-hidden />} title={t('liveCheck.notAsked')} hint={t('liveCheck.notAskedHint')} />
      ) : (
        <Notice icon={<CircleHelp className="h-4 w-4 shrink-0" aria-hidden />} title={t('liveCheck.unknownOutcome')} hint={t('liveCheck.unknownOutcomeHint')} />
      )}
    </div>
  )
}

function Notice({ icon, title, hint, children }: { icon: ReactNode; title: string; hint: string; children?: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-md border border-border/60 bg-muted/40 p-3">
      {icon}
      <div className="space-y-1">
        <p className="font-semibold">{title}</p>
        {children}
        <p className="text-muted-foreground">{hint}</p>
      </div>
    </div>
  )
}

/** Wasfaty+ answered: the order status and each line, ours beside theirs, each mismatch marked. */
function Compared({ check }: { check: WpLiveCheck }) {
  const { t } = useTranslation(NS)
  const mark = (on: boolean) => (on ? { 'data-mismatch': 'true' } : {})
  return (
    <>
      <p className={check.hasMismatch ? 'flex items-center gap-1 font-semibold text-destructive' : 'font-semibold'}>
        {check.hasMismatch && <TriangleAlert className="h-3.5 w-3.5" aria-hidden />}
        {t(check.hasMismatch ? 'liveCheck.hasMismatch' : 'liveCheck.allMatch')}
      </p>
      <table className="w-full">
        <thead className="text-muted-foreground">
          <tr>
            <th className="text-start font-medium">{t('liveCheck.line')}</th>
            <th className="text-start font-medium">{t('liveCheck.ours')}</th>
            <th className="text-start font-medium">{t('liveCheck.theirs')}</th>
            <th className="text-start font-medium">
              <span className="sr-only">{t('liveCheck.mismatch')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr data-live-order={check.statusMismatch ? 'mismatch' : 'match'} className={check.statusMismatch ? 'text-destructive' : undefined}>
            <td className="font-medium">{t('liveCheck.order')}</td>
            <td>
              <Ltr>{check.ourStatus}</Ltr>
            </td>
            <td>
              <Ltr>{check.theirStatus}</Ltr>
            </td>
            <td>{check.statusMismatch && <MismatchTag />}</td>
          </tr>
          {check.lines.map((l) => (
            <tr key={l.activityId} data-live-line={l.activityId} {...mark(l.mismatch)} className={l.mismatch ? 'text-destructive' : undefined}>
              <td>
                <Ltr>{l.tradeCode || l.genericCode}</Ltr>
              </td>
              <td>
                <Ltr>{l.ourAuthStatus}</Ltr>
                {l.ourRejectionReason && (
                  <span className="ms-2 text-destructive">
                    {t('liveCheck.rejection')} <bdi>{l.ourRejectionReason}</bdi>
                  </span>
                )}
              </td>
              <td>
                {check.authOutcome !== 'Answered' ? null : l.theyHaveIt ? (
                  <>
                    <Ltr>{l.theirAuthStatus}</Ltr>
                    {l.theirRejectionReason && (
                      <span className="ms-2 text-destructive">
                        {t('liveCheck.rejection')} <bdi>{l.theirRejectionReason}</bdi>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-muted-foreground">{t('liveCheck.theyHaveNone')}</span>
                )}
              </td>
              <td>{l.mismatch && <MismatchTag />}</td>
            </tr>
          ))}
          {check.unmatchedTheirLines.map((u, i) => (
            <tr key={`${u.tradeCode}-${i}`} data-live-unmatched={u.tradeCode} data-mismatch="true" className="text-destructive">
              <td>
                <Ltr>{u.tradeCode}</Ltr>
              </td>
              <td>{t('liveCheck.unmatched')}</td>
              <td>
                <Ltr>{u.authStatus}</Ltr>
                {u.rejectionReason && (
                  <span className="ms-2">
                    {t('liveCheck.rejection')} <bdi>{u.rejectionReason}</bdi>
                  </span>
                )}
              </td>
              <td>
                <MismatchTag />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {check.authOutcome === 'DidNotAnswer' && (
        <p className="text-muted-foreground" data-live-auth-outcome="DidNotAnswer">
          {t('liveCheck.authDidNotAnswer')}
          {check.authDidNotAnswerReason && (
            <>
              {' '}
              {t('liveCheck.why')} <bdi>{check.authDidNotAnswerReason}</bdi>
            </>
          )}
        </p>
      )}
    </>
  )
}

/** The mark a disagreement carries, here and on the order (`WpOrderView`). */
export function MismatchTag({ theirs }: { theirs?: string }) {
  const { t } = useTranslation(NS)
  return (
    <span className="inline-flex items-center gap-0.5 font-semibold text-destructive" data-live-mismatch={theirs === undefined ? undefined : ''}>
      <TriangleAlert className="h-3 w-3" aria-hidden />
      {t('liveCheck.mismatch')}
      {theirs !== undefined && (
        <>
          {' '}
          {t('liveCheck.theirsSay')} <Ltr>{theirs}</Ltr>
        </>
      )}
    </span>
  )
}

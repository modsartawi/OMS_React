import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, ListChecks } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import { outboxByConcern, outboxConcern, type WpOrderProcessing as Processing } from '@/core/models/wasfaty-plus-order-activity'
import { WP_ORDER_CONSOLE_ERRORS } from '@/core/models/wasfaty-plus-orders'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import { wpOrderProcessingKey, wpOrdersApi } from './api'

const NS = 'wasfaty-plus-orders'

/**
 * The order's processing (oms 1072; BackOffice 5050 `POST WasfatyWeb/WpOrders/Processing`), read ON DEMAND as the server
 * serves it, so a slow call log never slows the order (5048 R5): the outbox jobs — failed ones first, then stuck ones (not
 * done), then done ones, queue order within each — and the calls to Wasfaty+ (action, time, HTTP status, duration; never a
 * body). When the call log cannot be read the outbox is still listed.
 */
export default function WpOrderProcessing({ orderId }: { orderId: string }) {
  const { t } = useTranslation(NS)
  const read = useQuery({
    queryKey: wpOrderProcessingKey(orderId),
    queryFn: () => wpOrdersApi.processing(orderId),
    enabled: false,
    retry: false,
    staleTime: Infinity,
  })
  return (
    <div className="lg:col-span-3" data-section="processing">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('processing.title')}</h3>
          <p className="text-xs text-muted-foreground">{t('processing.hint')}</p>
        </div>
        <Button variant="secondary" onClick={() => void read.refetch()} disabled={read.isFetching} data-processing-run>
          {read.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <ListChecks className="h-3.5 w-3.5" aria-hidden />}
          {t(read.data ? 'processing.refresh' : 'processing.show')}
        </Button>
      </div>
      {read.isFetching && (
        <p className="text-xs text-muted-foreground" role="status">
          {t('processing.reading')}
        </p>
      )}
      {read.error && !read.isFetching && (
        <ErrorBanner
          title={t('processing.failedTitle')}
          message={apiErrorCode(read.error) === WP_ORDER_CONSOLE_ERRORS.orderNotFound ? t('processing.notFound') : apiErrorMessage(read.error, t('processing.failedFallback'))}
          className="p-3"
        />
      )}
      {read.data && !read.error && <Tables processing={read.data} />}
    </div>
  )
}

function Tables({ processing }: { processing: Processing }) {
  const { t } = useTranslation(NS)
  const jobs = outboxByConcern(processing.outbox)
  return (
    <div className="space-y-4 text-xs">
      <div>
        <h4 className="mb-1 font-semibold">{t('processing.outbox')}</h4>
        {jobs.length === 0 ? (
          <p className="text-muted-foreground">{t('processing.noOutbox')}</p>
        ) : (
          <table className="w-full">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-start font-medium">{t('processing.action')}</th>
                <th className="text-start font-medium">{t('processing.status')}</th>
                <th className="text-end font-medium">{t('processing.attempts')}</th>
                <th className="text-start font-medium">{t('processing.entry')}</th>
                <th className="text-start font-medium">{t('processing.lastAttempt')}</th>
                <th className="text-start font-medium">{t('processing.nextAttempt')}</th>
                <th className="text-end font-medium">{t('processing.duration')}</th>
                <th className="text-start font-medium">{t('processing.error')}</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => {
                const concern = outboxConcern(j)
                const flagged = concern !== 'done'
                return (
                  <tr
                    key={j.outboxId}
                    data-outbox={j.outboxId}
                    data-concern={flagged ? concern : undefined}
                    className={concern === 'failed' ? 'text-destructive' : concern === 'stuck' ? 'font-medium' : undefined}
                  >
                    <td>
                      <Ltr>{j.actionType}</Ltr>
                    </td>
                    <td>
                      <bdi>{j.statusName || j.status}</bdi>
                      {flagged && <span className="ms-1">({t(`processing.concern.${concern}`)})</span>}
                    </td>
                    <td className="text-end">
                      <Ltr>{formatFigure(j.attemptCount)}</Ltr>
                    </td>
                    <td>
                      <Ltr>{formatDateTime(j.entryTime)}</Ltr>
                    </td>
                    <td>
                      <Ltr>{formatDateTime(j.lastAttemptTime)}</Ltr>
                    </td>
                    <td>
                      <Ltr>{formatDateTime(j.nextAttemptTime)}</Ltr>
                    </td>
                    <td className="text-end">{j.durationMs > 0 && <Duration ms={j.durationMs} />}</td>
                    <td>
                      <bdi>{j.errorMessage}</bdi>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <div>
        <h4 className="mb-1 font-semibold">{t('processing.calls')}</h4>
        {processing.callsUnavailable ? (
          <p className="text-muted-foreground" data-calls-unavailable>
            {t('processing.callsUnavailable')}
          </p>
        ) : processing.calls.length === 0 ? (
          <p className="text-muted-foreground">{t('processing.noCalls')}</p>
        ) : (
          <>
            {processing.isCallsTruncated && <p className="mb-1 text-muted-foreground">{t('processing.callsTruncated')}</p>}
            <table className="w-full">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-start font-medium">{t('processing.action')}</th>
                  <th className="text-start font-medium">{t('processing.time')}</th>
                  <th className="text-end font-medium">{t('processing.httpStatus')}</th>
                  <th className="text-end font-medium">{t('processing.duration')}</th>
                  <th className="text-start font-medium">{t('processing.service')}</th>
                  <th className="text-start font-medium">{t('processing.error')}</th>
                </tr>
              </thead>
              <tbody>
                {processing.calls.map((c, i) => {
                  const failed = c.httpStatus === 0 || c.httpStatus >= 400 || c.errorMessage !== ''
                  return (
                    <tr key={`${c.actionName}-${c.time ?? ''}-${i}`} data-call={c.actionName} className={failed ? 'text-destructive' : undefined}>
                      <td>
                        <Ltr>{c.actionName}</Ltr>
                      </td>
                      <td>
                        <Ltr>{formatDateTime(c.time)}</Ltr>
                      </td>
                      <td className="text-end">
                        <Ltr>{c.httpStatus > 0 ? String(c.httpStatus) : ''}</Ltr>
                      </td>
                      <td className="text-end">
                        <Duration ms={c.durationMs} />
                      </td>
                      <td>
                        <Ltr>{c.serviceName}</Ltr>
                      </td>
                      <td>
                        <bdi>{c.errorMessage}</bdi>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  )
}

/** A duration in milliseconds: the figure isolated, the unit from the locale. */
function Duration({ ms }: { ms: number }) {
  const { t } = useTranslation(NS)
  return (
    <>
      <Ltr>{formatFigure(ms)}</Ltr> {t('processing.ms')}
    </>
  )
}

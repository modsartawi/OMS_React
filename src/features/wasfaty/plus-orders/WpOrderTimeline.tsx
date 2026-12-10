import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import {
  Ban,
  CheckCircle2,
  CircleDot,
  FilePlus2,
  type LucideIcon,
  PackageCheck,
  Receipt,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react'
import { isWpTimelineKind, type WpTimelineEvent, type WpTimelineKind } from '@/core/models/wasfaty-plus-order-activity'
import { usePermissions } from '@/core/permissions'
import { canOpenRetailInvoice, retailInvoicePath } from '@/core/reports/retail-invoice-path'
import Ltr from '@/core/ui/Ltr'
import { formatPair, fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'

const NS = 'wasfaty-plus-orders'

const ICONS: Record<WpTimelineKind, LucideIcon> = {
  Created: FilePlus2,
  Allocated: Store,
  StatusUpdate: CircleDot,
  Submitted: Send,
  AuthorizationResponse: ShieldCheck,
  Resubmit: RefreshCw,
  Swept: Trash2,
  Restored: RotateCcw,
  PickedUp: PackageCheck,
  Invoiced: Receipt,
  Cancelled: Ban,
}

/**
 * The order's timeline (oms 1072; BackOffice 5050): one list in the SERVER's time order (it merges every event table and
 * puts an untimed status update last), each event with its icon, time and detail. A failure reason or a rejection is
 * red; the invoice links to the sale by its store and transaction number.
 */
export default function WpOrderTimeline({ events }: { events: WpTimelineEvent[] }) {
  const { t } = useTranslation(NS)
  return (
    <div className="lg:col-span-3" data-section="timeline">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('timeline.title')}</h3>
      {events.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('timeline.none')}</p>
      ) : (
        <ol className="space-y-2 border-s border-border/60 ps-4">
          {events.map((e, i) => (
            <Event key={`${e.kind}-${e.time ?? 'untimed'}-${i}`} event={e} />
          ))}
        </ol>
      )}
    </div>
  )
}

function Event({ event: e }: { event: WpTimelineEvent }) {
  const { t } = useTranslation(NS)
  const known = isWpTimelineKind(e.kind)
  const Icon = known ? ICONS[e.kind as WpTimelineKind] : CheckCircle2
  const time = formatDateTime(e.time)
  const failedResubmit = e.kind === 'Resubmit' && e.isSuccess === false
  // A sweep's reason is why it was swept, not a failure; every other reason (a status update's or a response's failure,
  // a failed resubmit's error) is.
  const reasonIsFailure = e.kind !== 'Swept' && (e.kind !== 'Resubmit' || failedResubmit)
  return (
    <li className="text-xs" data-event={e.kind}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Icon className="h-3.5 w-3.5 shrink-0 self-center text-muted-foreground" aria-hidden />
        <span className="w-32 shrink-0 text-muted-foreground" data-event-time={time}>
          {time ? <Ltr>{time}</Ltr> : t('timeline.noTime')}
        </span>
        <span className="font-medium">{known ? t(`timeline.kind.${e.kind}`) : <Ltr>{e.kind}</Ltr>}</span>
        {e.status && (
          <span>
            {t('timeline.status')} <Ltr>{e.status}</Ltr>
          </span>
        )}
        {e.branchLicense && (
          <span>
            {t('timeline.branch')} <Ltr>{e.branchLicense}</Ltr>
          </span>
        )}
        {e.user && (
          <span>
            {t('timeline.user')} <Ltr>{e.user}</Ltr>
          </span>
        )}
        {e.kind === 'Resubmit' && e.isSuccess !== null && (
          <span className={failedResubmit ? 'text-destructive' : undefined}>{t(failedResubmit ? 'timeline.resubmitFailed' : 'timeline.resubmitOk')}</span>
        )}
        {e.ageDays !== null && <span data-event-age>{t('timeline.age', { count: e.ageDays, n: fsi(formatFigure(e.ageDays)) })}</span>}
        {e.kind === 'Invoiced' && e.trxNumber && <Invoice storeCode={e.storeCode} trxNumber={e.trxNumber} />}
      </div>
      {e.reason && (
        <p className={reasonIsFailure ? 'mt-0.5 ps-6 text-destructive' : 'mt-0.5 ps-6 text-muted-foreground'} data-event-reason>
          {t(reasonIsFailure ? 'timeline.failure' : 'timeline.reason')} <bdi>{e.reason}</bdi>
        </p>
      )}
      {e.lines.length > 0 && (
        <ul className="mt-0.5 space-y-0.5 ps-6">
          {e.lines.map((l, i) => (
            <li key={`${l.activityId}-${i}`} data-event-line={l.activityId}>
              <Ltr>{l.tradeCode || l.activityId}</Ltr>
              {l.authStatus && (
                <>
                  {' '}
                  <Ltr>{l.authStatus}</Ltr>
                </>
              )}
              {l.quantity !== null && (
                <>
                  {' '}
                  {t('timeline.quantity')} <Ltr>{formatFigure(l.quantity)}</Ltr>
                </>
              )}
              {l.rejectionReason && (
                <span className="ms-2 text-destructive" data-event-rejection>
                  {t('timeline.rejection')} <bdi>{l.rejectionReason}</bdi>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** The invoice's sale by its store and transaction number: a link to the Invoices screen for a user who may open it,
 *  plain text for one who may not (the link would only open a denial). */
function Invoice({ storeCode, trxNumber }: { storeCode: string; trxNumber: string }) {
  const canOpen = canOpenRetailInvoice(usePermissions())
  const sale = <Ltr>{storeCode ? formatPair(storeCode, trxNumber) : trxNumber}</Ltr>
  return canOpen ? (
    <Link to={retailInvoicePath(storeCode, trxNumber)} className="text-primary hover:underline" data-event-invoice>
      {sale}
    </Link>
  ) : (
    <span data-event-invoice>{sale}</span>
  )
}

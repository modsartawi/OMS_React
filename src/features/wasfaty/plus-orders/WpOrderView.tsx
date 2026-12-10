import type { ReactNode } from 'react'
import type { WpLiveCheckLine } from '@/core/models/wasfaty-plus-order-activity'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Check, Loader2, X } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import {
  WP_ORDER_CONSOLE_ERRORS,
  WP_ORDER_FLAGS,
  WP_ORDER_STAMPS,
  type WpOrderDetail,
  type WpOrderLine,
} from '@/core/models/wasfaty-plus-orders'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatRange } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure, formatMoney } from '@/core/util/number-format'
import { wpOrderDetailKey, wpOrdersApi } from './api'
import WpOrderLiveCheck, { MismatchTag, useWpLiveCheck } from './WpOrderLiveCheck'
import WpOrderProcessing from './WpOrderProcessing'
import WpOrderTimeline from './WpOrderTimeline'
import PatientReveal from './WpPatientReveal'

const NS = 'wasfaty-plus-orders'

/**
 * One Wasfaty+ order (oms 1071; BackOffice 5049 `POST WasfatyWeb/WpOrders/Detail`), read-only: the **header** (status,
 * store and branch, pickup or delivery with its slot, every lifecycle stamp the order reached), the **patient** (name and
 * the MASKED national id only) and the **lines** with their trade drugs, the selected one marked.
 *
 * The view is a stack of sections, each its own component reading the one detail answer: later slices add theirs here
 * without touching the others — 1072 the live check (whose mismatches also mark the header's status and each line), the
 * timeline and the processing; 1073 the patient reveal (inside `PatientSection`, `WpPatientReveal`). The order id is in
 * page state, never the address.
 */
export default function WpOrderView({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const { t } = useTranslation(NS)
  const detail = useQuery({
    queryKey: wpOrderDetailKey(orderId),
    queryFn: () => wpOrdersApi.detail(orderId),
    retry: false,
  })

  return (
    <section className="rounded-lg border border-border/60 bg-card p-4" data-wp-order={orderId} aria-label={t('order.title')}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold">
          {t('order.title')} {detail.data && <Ltr>{detail.data.orderNo}</Ltr>}
        </h2>
        <Button variant="ghost" onClick={onClose} data-close-order>
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('order.close')}
        </Button>
      </header>
      {detail.status === 'pending' ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" data-order-state="reading">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('order.reading')}
        </p>
      ) : detail.status === 'error' ? (
        <div data-order-state={apiErrorCode(detail.error) === WP_ORDER_CONSOLE_ERRORS.orderNotFound ? 'notFound' : 'failed'}>
          <ErrorBanner
            title={t('order.failedTitle')}
            message={apiErrorCode(detail.error) === WP_ORDER_CONSOLE_ERRORS.orderNotFound ? t('order.notFound') : apiErrorMessage(detail.error, t('order.failedFallback'))}
            className="p-3"
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3" data-order-state="found">
          <HeaderSection orderId={orderId} order={detail.data} />
          <PatientSection order={detail.data} />
          <LinesSection orderId={orderId} lines={detail.data.lines} />
          <WpOrderLiveCheck orderId={orderId} />
          <WpOrderTimeline events={detail.data.timeline} />
          <WpOrderProcessing orderId={orderId} />
        </div>
      )}
    </section>
  )
}

function HeaderSection({ orderId, order }: { orderId: string; order: WpOrderDetail }) {
  const { t } = useTranslation(NS)
  // 1072: a live check that found Wasfaty+ disagreeing marks the status here.
  const live = useWpLiveCheck(orderId).data
  const slot = formatRange(order.deliveryTimeSlotStartTime, order.deliveryTimeSlotEndTime)
  const flags = WP_ORDER_FLAGS.filter((f) => order.flags[f])
  return (
    <div className="lg:col-span-2" data-section="header">
      <div className="grid gap-4 sm:grid-cols-2">
        <Facts title={t('header.title')}>
          <Fact label={t('header.orderNo')} value={order.orderNo} />
          <Fact label={t('header.status')} value={order.orderStatus} />
          {live?.statusMismatch && (
            <dd className="col-start-2">
              <MismatchTag theirs={live.theirStatus} />
            </dd>
          )}
          <Fact label={t('header.orderId')} value={order.orderId} />
          <Fact label={t('header.erxReference')} value={order.erxReference} />
          <Fact label={t('header.store')} value={order.storeCode} />
          <Fact label={t('header.branch')} value={order.branchLicense} />
          <Fact label={t('header.division')} free={order.branchDivision} />
          <Fact label={t('header.vendor')} value={order.vendorId} />
          <Fact label={t('header.fulfilment')} free={t(order.isPickup ? 'header.pickup' : 'header.delivery')} />
          {!order.isPickup && <Fact label={t('header.deliveryDate')} value={order.deliveryDate} />}
          <Fact label={t('header.slot')} value={slot} />
          <Fact label={t('header.materialStatus')} value={order.materialStatus} />
          <Fact label={t('header.responseType')} value={order.responseType} />
          <Fact label={t('header.user')} value={order.userId} />
        </Facts>
        <div className="space-y-4">
          <Facts title={t('header.stamps')}>
            {WP_ORDER_STAMPS.map((s) =>
              order.stamps[s] ? (
                <Fact key={s} label={t(`stamp.${s}`)} value={formatDateTime(order.stamps[s])} data={{ 'data-stamp': s }} />
              ) : null,
            )}
          </Facts>
          {flags.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('header.flags')}</h3>
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {flags.map((f) => (
                  <li key={f} className="rounded-full border border-border/60 px-2 py-0.5" data-flag={f}>
                    {t(`flag.${f}`)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** The patient as the console shows them by default: the name and the MASKED national id (spec 5048 D5), then 1073's
 *  logged "Show patient details" reveal. */
function PatientSection({ order }: { order: WpOrderDetail }) {
  const { t } = useTranslation(NS)
  return (
    <div data-section="patient">
      <Facts title={t('patient.title')}>
        <Fact label={t('patient.name')} free={order.patientName} />
        <Fact label={t('patient.nationalId')} value={order.maskedNationalId} data={{ 'data-masked-national-id': '' }} />
      </Facts>
      {order.maskedNationalId && <p className="mt-2 text-xs text-muted-foreground">{t('patient.masked')}</p>}
      <PatientReveal orderId={order.orderId} />
    </div>
  )
}

function LinesSection({ orderId, lines }: { orderId: string; lines: WpOrderLine[] }) {
  const { t } = useTranslation(NS)
  // 1072: a live check's disagreeing lines are marked on the order's own lines too.
  const live = useWpLiveCheck(orderId).data
  return (
    <div className="lg:col-span-3" data-section="lines">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('lines.title')}</h3>
      {lines.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('lines.none')}</p>
      ) : (
        <ul className="space-y-3">
          {lines.map((line) => (
            <Line key={line.activityId} line={line} live={live?.lines.find((l) => l.activityId === line.activityId)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Line({ line, live }: { line: WpOrderLine; live?: WpLiveCheckLine }) {
  const { t } = useTranslation(NS)
  return (
    <li className="rounded-md border border-border/60 p-3" data-line={line.activityId}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
        <span className="text-sm font-medium">
          <Ltr>{line.genericCode}</Ltr>
        </span>
        <span>
          {t('lines.status')} <Ltr>{line.activityStatus}</Ltr>
        </span>
        {live?.mismatch && <MismatchTag theirs={live.theirAuthStatus} />}
        {line.materialStatus && (
          <span>
            {t('lines.materialStatus')} <Ltr>{line.materialStatus}</Ltr>
          </span>
        )}
        {line.duration && (
          <span>
            {t('lines.duration')} <Ltr>{line.duration}</Ltr>
          </span>
        )}
        <span>
          {t('lines.refills')} <Ltr>{formatFigure(line.refills)}</Ltr>
        </span>
        {line.selectedQuantity > 0 && (
          <span>
            {t('lines.selectedQuantity')} <Ltr>{formatFigure(line.selectedQuantity)}</Ltr>
          </span>
        )}
        {line.wasfatyPrice > 0 && (
          <span>
            {t('lines.price')} <Ltr>{formatMoney(line.wasfatyPrice)}</Ltr>
          </span>
        )}
      </div>
      {(line.instructions || line.arabicInstructions) && (
        <p className="mt-1 text-xs text-muted-foreground">
          <bdi>{line.instructions}</bdi>
          {line.arabicInstructions && (
            <>
              {' '}
              <bdi>{line.arabicInstructions}</bdi>
            </>
          )}
        </p>
      )}
      {line.rejectionReason && (
        <p className="mt-1 text-xs text-destructive" data-rejection>
          {t('lines.rejection')} <bdi>{line.rejectionReason}</bdi>
        </p>
      )}
      <div className="mt-2">
        {line.tradeDrugs.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('lines.noTradeDrugs')}</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="text-start font-medium">{t('lines.code')}</th>
                <th className="text-start font-medium">{t('lines.name')}</th>
                <th className="text-start font-medium">{t('lines.material')}</th>
                <th className="text-start font-medium">{t('lines.wasfatyCode')}</th>
                <th className="text-end font-medium">{t('lines.quantity')}</th>
                <th className="text-end font-medium">{t('lines.stock')}</th>
                <th className="text-end font-medium">{t('lines.price')}</th>
                <th className="text-start font-medium">{t('lines.materialStatus')}</th>
              </tr>
            </thead>
            <tbody>
              {line.tradeDrugs.map((d, i) => (
                <tr key={`${d.code}-${i}`} data-trade={d.code} data-selected={d.isSelected ? 'true' : undefined} className={d.isSelected ? 'bg-primary/10 font-medium' : undefined}>
                  <td>
                    <Ltr>{d.code}</Ltr>
                  </td>
                  <td>
                    <bdi>{d.name}</bdi>
                    {d.isSelected && (
                      <span className="ms-2 inline-flex items-center gap-0.5 text-primary">
                        <Check className="h-3 w-3" aria-hidden />
                        {t('lines.selected')}
                      </span>
                    )}
                  </td>
                  <td>
                    <Ltr>{d.materialNumber}</Ltr>
                  </td>
                  <td>
                    <Ltr>{d.wasfatyCode}</Ltr>
                  </td>
                  <td className="text-end">
                    <Ltr>{formatFigure(d.quantity)}</Ltr>
                  </td>
                  <td className="text-end">
                    <Ltr>{formatFigure(d.stockQty)}</Ltr>
                  </td>
                  <td className="text-end">
                    <Ltr>{formatMoney(d.wasfatyPrice)}</Ltr>
                  </td>
                  <td>
                    <Ltr>{d.materialStatus}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </li>
  )
}

function Facts({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">{children}</dl>
    </div>
  )
}

/** One fact: `value` is a machine value (isolated LTR), `free` is free text (isolated, its own direction). */
function Fact({ label, value, free, data }: { label: string; value?: string; free?: string; data?: Record<`data-${string}`, string> }) {
  const shown = value ?? free ?? ''
  if (!shown) return null
  return (
    <>
      <dt className="text-muted-foreground">
        <bdi>{label}</bdi>
      </dt>
      <dd {...data}>{value !== undefined ? <Ltr>{value}</Ltr> : <bdi>{free}</bdi>}</dd>
    </>
  )
}

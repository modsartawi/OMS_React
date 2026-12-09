import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Loader2, X } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { AprModel, WasfatyAprRow } from '@/core/models/wasfaty-inquiry'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { formatDateTime } from '@/core/util/date-format'
import { formatMoney } from '@/core/util/number-format'
import { lookupHref } from '@/core/wasfaty/lookup'
import { WASFATY_APPROVALS_PATH } from '@/core/wasfaty/routes'
import { aprsApi, aprViewKey } from './api'

/**
 * One approval request's drill-down (oms 1066): its status, the authorization, the diagnoses and the activities. It reads
 * the model embedded in the look-up's answer, as WPF does; only a row without one asks `WasfatyWeb/Aprs/{id}/View`.
 *
 * 🚩 READ-ONLY. WPF's Request approval, Claim submission and Print stickers are stubs there and are not copied; the only
 * control here is Close.
 */
export default function ApprovalDetail({ row, reference }: { row: WasfatyAprRow; reference: string }) {
  const { t } = useTranslation('wasfaty-approvals')
  const view = useQuery({
    queryKey: aprViewKey(row.id),
    queryFn: () => aprsApi.view(row.id),
    enabled: row.model === null,
    retry: false,
    retryOnMount: false,
  })
  const model = row.model ?? view.data ?? null

  return (
    <section className="rounded-lg border border-border/60 bg-card p-4" data-apr-detail={row.id} aria-label={t('detail.title')}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold">
          {t('detail.title')} <Ltr>{row.aprId || String(row.id)}</Ltr>
        </h2>
        <Link to={lookupHref(WASFATY_APPROVALS_PATH, { ref: reference, open: null })} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" data-close-detail>
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('detail.close')}
        </Link>
      </header>
      <div className="grid gap-4 lg:grid-cols-3">
        <Block title={t('detail.status')} section="status">
          <Fact label={t('col.status')} free={row.status} />
          <Flag label={t('col.approved')} name="approved" on={row.approved} />
          <Flag label={t('col.partially')} name="partially" on={row.partially} />
          <Flag label={t('col.downloaded')} name="downloaded" on={row.downloaded} />
          <Fact label={t('col.downloadedTime')} value={formatDateTime(row.downloadedTime)} />
          <Flag label={t('detail.flaggedDownload')} name="flaggedDownload" on={row.flaggedDownload} />
          <Flag label={t('col.claimSubmission')} name="claimSubmission" on={row.claimSubmission} />
          <Flag label={t('col.cancelled')} name="cancelled" on={row.cancelled} />
          <Fact label={t('col.cancelledTime')} value={formatDateTime(row.cancelledTime)} />
          <Flag label={t('col.canDispensed')} name="canDispensed" on={row.canDispensed} />
          <Fact label={t('col.downloadAttemptCount')} value={String(row.downloadAttemptCount)} />
          <Fact label={t('col.cancelledAttemptCount')} value={String(row.cancelledAttemptCount)} />
          <Fact label={t('col.message')} free={row.message} />
        </Block>
        {model ? (
          <Authorization model={model} />
        ) : row.model === null && view.isError ? (
          <div className="lg:col-span-2">
            <ErrorBanner title={t('detail.viewFailed')} message={apiErrorMessage(view.error, t('lookup.failedFallback'))} className="p-3" />
          </div>
        ) : row.model === null && view.isPending ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground lg:col-span-2" role="status">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
            {t('detail.viewReading')}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground lg:col-span-2" data-no-model>
            {t('detail.noModel')}
          </p>
        )}
      </div>
    </section>
  )
}

function Authorization({ model }: { model: AprModel }) {
  const { t } = useTranslation('wasfaty-approvals')
  return (
    <>
      <Block title={t('detail.authorization')} section="authorization">
        <Fact label={t('detail.result')} free={model.result} />
        <Fact label={t('detail.authorizationId')} value={model.authorizationId} />
        <Fact label={t('detail.payerAuthorizationId')} value={model.payerAuthorizationId} />
        <Fact label={t('detail.denialCode')} value={model.denialCode} />
        <Fact label={t('detail.start')} value={model.start} />
        <Fact label={t('detail.end')} value={model.end} />
        <Fact label={t('detail.patientName')} free={model.patientName} />
        <Fact label={t('detail.contact')} value={model.contactNumber} />
        <Fact label={t('detail.limit')} value={formatMoney(model.limit)} />
        <Fact label={t('detail.facility')} value={model.facilityId} />
        <Fact label={t('detail.encounterType')} value={model.encounterType} />
        <Fact label={t('detail.payer')} value={model.payerId} />
        <Fact label={t('detail.comments')} free={model.comments} />
      </Block>
      <Block title={t('detail.diagnoses')} section="diagnoses">
        {model.diagnoses.length === 0 ? (
          <p className="col-span-2 text-xs text-muted-foreground">{t('detail.none')}</p>
        ) : (
          model.diagnoses.map((d, i) => <Fact key={i} label={d.type} value={d.code} />)
        )}
      </Block>
      <div className="overflow-x-auto lg:col-span-3" data-section="activities">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('detail.activities')}</h3>
        {model.activities.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('detail.none')}</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-muted-foreground">
              <tr>
                {(['itemNumber', 'description', 'quantity', 'pack', 'list', 'net', 'patientShare', 'paymentAmount', 'approved', 'denial', 'instructions'] as const).map((k) => (
                  <th key={k} className="pe-3 text-start font-medium">
                    {t(`activity.${k}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {model.activities.map((a, i) => (
                <tr key={`${a.id}-${i}`} data-activity={a.id} className="align-top">
                  <td className="pe-3">
                    <Ltr>{a.itemNumber}</Ltr>
                  </td>
                  <td className="pe-3">
                    <bdi>{a.description}</bdi>
                  </td>
                  <td className="pe-3">
                    <Ltr>{String(a.quantity)}</Ltr>
                  </td>
                  <td className="pe-3">
                    <Ltr>{a.packQuantity ? `${a.packQuantity} ${a.packType}`.trim() : a.packType}</Ltr>
                  </td>
                  <td className="pe-3">
                    <Ltr>{formatMoney(a.list)}</Ltr>
                  </td>
                  <td className="pe-3">
                    <Ltr>{formatMoney(a.net)}</Ltr>
                  </td>
                  <td className="pe-3">
                    <Ltr>{formatMoney(a.patientShare)}</Ltr>
                  </td>
                  <td className="pe-3">
                    <Ltr>{formatMoney(a.paymentAmount)}</Ltr>
                  </td>
                  <td className="pe-3" data-on={a.approved}>
                    {t(a.approved ? 'value.yes' : 'value.no')}
                  </td>
                  <td className="pe-3">
                    {a.denialCode && <Ltr>{a.denialCode}</Ltr>} <bdi>{a.denialDescription}</bdi>
                    {a.comments && (
                      <span className="block text-muted-foreground">
                        <bdi>{a.comments}</bdi>
                      </span>
                    )}
                  </td>
                  <td>
                    <bdi>{a.instructions}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

function Block({ title, section, children }: { title: string; section: string; children: ReactNode }) {
  return (
    <div data-section={section}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">{children}</dl>
    </div>
  )
}

/** One fact: `value` is a machine value (isolated LTR), `free` is free text (isolated, its own direction). */
function Fact({ label, value, free }: { label: string; value?: string; free?: string }) {
  const shown = value ?? free ?? ''
  if (!shown) return null
  return (
    <>
      <dt className="text-muted-foreground">
        <bdi>{label}</bdi>
      </dt>
      <dd>{value !== undefined ? <Ltr>{value}</Ltr> : <bdi>{free}</bdi>}</dd>
    </>
  )
}

/** A yes/no fact of the request's status, read-only. */
function Flag({ label, name, on }: { label: string; name: string; on: boolean }) {
  const { t } = useTranslation('wasfaty-approvals')
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd data-flag={name} data-on={on} className={on ? 'font-medium' : 'text-muted-foreground'}>
        {t(on ? 'value.yes' : 'value.no')}
      </dd>
    </>
  )
}

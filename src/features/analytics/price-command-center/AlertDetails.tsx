import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import { formatMoneyIn, formatMoneyOfUnknownCurrency } from '@/core/money'
import type {
  PriceAlertMeasure,
  PriceAlertView,
  PriceHistoryPart,
  PriceHistoryRow,
  PriceMeasureFigures,
  PriceWatchProtectionMark,
} from '@/core/models/price-watch'
import type { ProtectBody } from '@/core/models/price-watch-protected'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import { canManagePriceWatch } from './access'
import { formatGapPercent } from './alerts'
import { priceAlertsApi, protectedApi } from './api'
import { historyShown, historyWho, isStamped, priceSetState, reasonNameOf, signedPercent } from './decisions'
import { ProtectDialog } from './ProtectedDialogs'
import { dayOf, isSwitchedOff, reasonName } from './protected'

const NS = 'price-command-center'
/** Under the alerts' prefix, so an accept or a dismissal reads the history again with the list. */
export const historyKey = (alertId: string) => ['price-watch', 'alerts', 'history', alertId] as const
/** Every dismissal reason, retired ones too: names an earlier dismissal's code. */
export const allReasonsKey = ['price-watch', 'reasons', 'all'] as const
/** The protected list's reads (oms 1055): protecting from an alert refreshes them too. */
const PROTECTED_KEY = ['price-watch', 'protected'] as const

/**
 * What one price alert says about the decisions around it (oms 1054, BackOffice spec 4922): the protected mark, the
 * earlier dismissal it came back in spite of, the last decision and its note, the price proposed beside the price set,
 * the eight-week result, and the history of this product and of its brand in the sub-category — each part only when
 * the server returns it. With the Manage grant, an unprotected product can be protected from here.
 */
export default function AlertDetails({ alert }: { alert: PriceAlertView }) {
  return (
    <div className="flex flex-col gap-3" data-alert-details={alert.alertId}>
      {alert.protected && <ProtectionMark mark={alert.protected} />}
      {alert.earlierDismissal && <EarlierDismissal alert={alert} />}
      {alert.decision && <Decision alert={alert} />}
      {alert.priceSet && <PriceSet alert={alert} />}
      {alert.measure && <Measure measure={alert.measure} currency={alert.currency} />}
      {!alert.protected && <ProtectFromAlert alert={alert} />}
      <History alertId={alert.alertId} />
    </div>
  )
}

function Part({ data, title, children }: { data: Record<string, string>; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 rounded-lg border border-border/60 bg-card/40 p-3 text-sm" {...data}>
      <h4 className="text-xs font-semibold text-muted-foreground">{title}</h4>
      {children}
    </section>
  )
}

/**
 * "Protected": the words, an icon and who, when, why — never colour alone. The product's prices are still shown around
 * it. Exported for the drill-down, where the comparison carries the same mark.
 */
export function ProtectionMark({ mark }: { mark: PriceWatchProtectionMark }) {
  const { t, i18n } = useTranslation(NS)
  return (
    <section className="flex flex-col gap-1 rounded-lg border border-border/60 bg-card/40 p-3 text-sm" data-alert-protected={mark.entryId}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge sev="go">
          <ShieldCheck className="h-3 w-3" aria-hidden />
          {t('decisions.protected.badge')}
        </StatusBadge>
        <span className="text-xs text-muted-foreground" data-protected-scope={mark.scopeKind}>
          {t(`decisions.protected.scope.${mark.scopeKind}`, { value: fsi(mark.scopeValue) })}
        </span>
      </div>
      <div>
        <span className="text-xs text-muted-foreground">{t('decisions.reason')} </span>
        <bdi>{reasonName(mark.reasonNameEn, mark.reasonNameAr, i18n.language) || mark.reasonCode}</bdi>
      </div>
      {mark.note && (
        <div className="text-xs">
          <span className="text-muted-foreground">{t('decisions.note')} </span>
          <bdi>{mark.note}</bdi>
        </div>
      )}
      <div className="text-xs text-muted-foreground">
        {t('decisions.protected.byWhen', { by: fsi(mark.protectedBy), at: fsi(formatDateTime(mark.protectedAt)) })}
        {' · '}
        {t('decisions.protected.review', { day: fsi(dayOf(mark.reviewDate)) })}
      </div>
      <p className="text-xs text-muted-foreground">{t('decisions.protected.pricesStillShown')}</p>
    </section>
  )
}

function EarlierDismissal({ alert }: { alert: PriceAlertView }) {
  const { t, i18n } = useTranslation(NS)
  const all = useQuery({ queryKey: allReasonsKey, queryFn: () => priceAlertsApi.allReasons(), retry: false, staleTime: 5 * 60_000 })
  const earlier = alert.earlierDismissal!
  return (
    <Part data={{ 'data-alert-earlier': '' }} title={t('decisions.earlier.heading')}>
      <p>
        {t('decisions.earlier.sentence', {
          day: fsi(dayOf(earlier.dismissedAt)),
          reason: fsi(reasonNameOf(earlier.reason, all.data, i18n.language)),
          gap: fsi(formatGapPercent(earlier.gapPercent)),
        })}
      </p>
    </Part>
  )
}

function Decision({ alert }: { alert: PriceAlertView }) {
  const { t, i18n } = useTranslation(NS)
  const decision = alert.decision!
  return (
    <Part data={{ 'data-alert-decision': decision.eventType }} title={t('decisions.decision.heading')}>
      <p>{t(`decisions.decision.${decision.eventType}`, { by: fsi(decision.by), at: fsi(formatDateTime(decision.at)) })}</p>
      {decision.reason && (
        <div>
          <span className="text-xs text-muted-foreground">{t('decisions.reason')} </span>
          <bdi>{reasonName(decision.reason.nameEn, decision.reason.nameAr, i18n.language) || decision.reason.reasonCode}</bdi>
        </div>
      )}
      <div className="text-xs">
        <span className="text-muted-foreground">{t('decisions.note')} </span>
        {decision.note ? <bdi>{decision.note}</bdi> : <span className="text-muted-foreground">{t('decisions.noNote')}</span>}
      </div>
    </Part>
  )
}

function PriceSet({ alert }: { alert: PriceAlertView }) {
  const { t } = useTranslation(NS)
  const set = alert.priceSet!
  const state = priceSetState(set)
  // Never accepted and no side named as closing the gap: nothing to say, so no part at all.
  if (state === 'gapClosedOnly' && !set.gapClosedBy) return null
  const money = (v: number | null) => formatMoneyIn(v, alert.currency)
  return (
    <Part data={{ 'data-alert-price-set': state }} title={t('decisions.priceSet.heading')}>
      {state !== 'gapClosedOnly' && (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <span>
              <span className="text-xs text-muted-foreground">{t('decisions.priceSet.proposed')} </span>
              <Ltr>{money(set.proposedPrice)}</Ltr>
            </span>
            <span className="font-medium">
              <span className="text-xs font-normal text-muted-foreground">{t('decisions.priceSet.set')} </span>
              {set.priceSet !== null ? <Ltr>{money(set.priceSet)}</Ltr> : <span className="font-normal text-muted-foreground">{t('decisions.priceSet.none')}</span>}
            </span>
          </div>
          <p className="text-xs">
            {t(`decisions.priceSet.state.${state}`, {
              day: fsi(dayOf(set.priceSetDay)),
              days: fsi(formatFigure(set.daysTaken ?? 0)),
              accepted: fsi(dayOf(set.acceptedAt)),
            })}
          </p>
        </>
      )}
      {set.gapClosedBy && (
        <p className="text-xs" data-alert-gap-closed={set.gapClosedBy}>
          {t(`decisions.gapClosed.${set.gapClosedBy}`, { defaultValue: t('decisions.gapClosed.unknown') })}
        </p>
      )}
    </Part>
  )
}

function Measure({ measure, currency }: { measure: PriceAlertMeasure; currency: string }) {
  const { t } = useTranslation(NS)
  const money = (v: number) => formatMoneyIn(v, currency)
  return (
    <Part data={{ 'data-alert-measure': measure.status }} title={t('decisions.measure.heading')}>
      {measure.status === 'MEASURED' ? (
        <>
          <p className="text-xs font-medium">{t('decisions.measure.reading')}</p>
          {measure.product && <Figures label={t('decisions.measure.product')} figures={measure.product} currency={currency} />}
          {measure.group && (
            <Figures
              label={t('decisions.measure.group', { n: fsi(formatFigure(measure.groupProducts ?? 0)) })}
              figures={measure.group}
              currency={currency}
            />
          )}
          <p className="text-xs text-muted-foreground">
            {t('decisions.measure.expected', { value: fsi(money(measure.expectedGain)) })}
          </p>
        </>
      ) : measure.status === 'NOT_MEASURABLE' ? (
        <p data-alert-measure-reason={measure.notMeasurableReason}>
          {t(`decisions.measure.notMeasurable.${measure.notMeasurableReason}`, { defaultValue: t('decisions.measure.notMeasurable.unknown') })}
        </p>
      ) : measure.status === 'WAITING' ? (
        <p>{t('decisions.measure.waiting', { day: fsi(dayOf(measure.dueDay)), change: fsi(dayOf(measure.changeDay)) })}</p>
      ) : (
        // A status this page does not know yet is shown as its code, never read as waiting.
        <p className="font-mono text-xs">
          <bdi>{measure.status}</bdi>
        </p>
      )}
      {!measure.marginRead && <p className="text-xs text-muted-foreground">{t('decisions.measure.marginNotRead')}</p>}
    </Part>
  )
}

function Figures({ label, figures: f, currency }: { label: string; figures: PriceMeasureFigures; currency: string }) {
  const { t } = useTranslation(NS)
  const change = (p: number | null) => (p === null ? t('decisions.measure.noBefore') : signedPercent(p))
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs" data-measure-figures="">
      <span className="font-medium">{label}</span>
      <span>
        {t('decisions.measure.units', { before: fsi(formatFigure(f.unitsBefore)), after: fsi(formatFigure(f.unitsAfter)) })}{' '}
        <Ltr>{change(f.unitsChangePercent)}</Ltr>
      </span>
      <span>
        {t('decisions.measure.value', { before: fsi(formatMoneyIn(f.valueBefore, currency)), after: fsi(formatMoneyIn(f.valueAfter, currency)) })}{' '}
        <Ltr>{change(f.valueChangePercent)}</Ltr>
      </span>
    </div>
  )
}

/**
 * Protect the product from the alert (BO 4923): a category manager's own product, a reason, an optional note and a
 * review date. Shown with the Manage grant only, and only while the protected list's switch is on (its reasons read).
 * Protecting closes the product's live alerts as PROTECTED, so the alerts and the protected list are read again.
 */
function ProtectFromAlert({ alert }: { alert: PriceAlertView }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const canManage = canManagePriceWatch(usePermissions())
  const [open, setOpen] = useState(false)
  const reasons = useQuery({ queryKey: [...PROTECTED_KEY, 'reasons'], queryFn: () => protectedApi.reasons(), retry: false, enabled: canManage })
  const list = useQuery({
    queryKey: [...PROTECTED_KEY, 'list', { state: 'live' }],
    queryFn: () => protectedApi.list({ state: 'live' }),
    retry: false,
    enabled: canManage && open,
  })
  const protect = useMutation({
    mutationFn: (body: ProtectBody) => protectedApi.protect(body),
    onSuccess: () => {
      setOpen(false)
      toast.success(t('decisions.protect.done'))
      void client.invalidateQueries({ queryKey: ['price-watch'] })
    },
  })
  if (!canManage || !reasons.data || isSwitchedOff(reasons.error)) return null
  return (
    <div className="flex flex-wrap items-center gap-2" data-alert-protect={alert.materialNumber}>
      <Button variant="outlined" onClick={() => (protect.reset(), setOpen(true))} data-alert-protect-open="">
        <ShieldCheck className="h-3 w-3" aria-hidden />
        {t('decisions.protect.action')}
      </Button>
      <span className="text-xs text-muted-foreground">{t('decisions.protect.hint')}</span>
      {open && list.isError && (
        <ErrorBanner className="p-2" title={t('protectedList.failed')} message={apiErrorMessage(list.error, t('protectedList.failedHint'))} />
      )}
      {open && list.data && (
        <ProtectDialog
          title={t('decisions.protect.title', { material: fsi(alert.materialNumber) })}
          confirmLabel={t('decisions.protect.confirm')}
          initial={{ scopeKind: 'PRODUCT', scopeValue: alert.materialNumber, reason: '', note: '', reviewDate: dayOf(list.data.defaultReviewDate) }}
          reasons={reasons.data}
          maxReviewDate={list.data.maxReviewDate}
          busy={protect.isPending}
          error={protect.error}
          onEdit={() => protect.error && protect.reset()}
          onConfirm={(body) => !protect.isPending && protect.mutate(body)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}

/** The history (BO 4929): this product first, then its brand in the sub-category. Absent while the route is switched off. */
function History({ alertId }: { alertId: string }) {
  const { t } = useTranslation(NS)
  const history = useQuery({ queryKey: historyKey(alertId), queryFn: () => priceAlertsApi.history(alertId), retry: false })
  if (!historyShown(history.error)) return null
  if (history.isError)
    return <ErrorBanner className="p-3" title={t('decisions.history.failed')} message={apiErrorMessage(history.error, t('alerts.failedHint'))} />
  if (!history.data)
    return (
      <p className="text-xs text-muted-foreground" data-alert-history-loading="">
        {t('decisions.history.loading')}
      </p>
    )
  const h = history.data
  return (
    <section className="flex flex-col gap-3" data-alert-history={alertId}>
      <h4 className="text-xs font-semibold text-muted-foreground">{t('decisions.history.heading', { day: fsi(dayOf(h.from)) })}</h4>
      <HistoryPart name="product" title={t('decisions.history.product', { material: fsi(h.materialNumber) })} part={h.product} />
      <HistoryPart
        name="group"
        title={h.brand && h.subCategory ? t('decisions.history.group', { brand: fsi(h.brand), subCategory: fsi(h.subCategory) }) : t('decisions.history.groupUnknown')}
        part={h.group}
      />
    </section>
  )
}

function HistoryPart({ name, title, part }: { name: 'product' | 'group'; title: string; part: PriceHistoryPart }) {
  const { t } = useTranslation(NS)
  const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
  return (
    <div className="flex flex-col gap-1" data-history-part={name}>
      <h5 className="text-xs font-medium">{title}</h5>
      {part.rows.length === 0 ? (
        <p className="rounded-lg border border-border/60 bg-card/40 p-3 text-sm text-muted-foreground" data-history-empty={`${name}:${part.emptyReason}`}>
          {t(`decisions.history.empty.${part.emptyReason || 'NO_DECISIONS'}`, { defaultValue: t('decisions.history.empty.NO_DECISIONS') })}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th className={th}>{t('decisions.history.columns.day')}</th>
                <th className={th}>{t('decisions.history.columns.subject')}</th>
                <th className={th}>{t('decisions.history.columns.decision')}</th>
                <th className={th}>{t('decisions.history.columns.prices')}</th>
                <th className={th}>{t('decisions.history.columns.result')}</th>
                <th className={th}>{t('decisions.history.columns.who')}</th>
              </tr>
            </thead>
            <tbody>
              {part.rows.map((row) => (
                <HistoryRow key={`${row.kind}|${row.id}|${row.day}|${row.decision}`} row={row} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {part.hasMore && (
        <p className="text-xs text-muted-foreground" data-history-more={name}>
          {t('decisions.history.more')}
        </p>
      )}
    </div>
  )
}

function HistoryRow({ row }: { row: PriceHistoryRow }) {
  const { t, i18n } = useTranslation(NS)
  const td = 'px-2 py-2 align-top text-xs'
  const who = historyWho(row)
  const money = (v: number | null) => formatMoneyOfUnknownCurrency(v)
  const isEntry = row.kind === 'PROTECTED_ENTRY'
  return (
    <tr className="border-t border-border/60" data-history-row={row.id}>
      <td className={td + ' whitespace-nowrap'}>
        <Ltr>{isStamped(row.day) ? dayOf(row.day) : ''}</Ltr>
      </td>
      <td className={td}>
        {isEntry ? (
          <span>{t(`decisions.protected.scope.${row.scopeKind}`, { value: fsi(row.scopeValue), defaultValue: fsi(row.scopeValue) })}</span>
        ) : (
          <span className="font-mono">
            <Ltr>
              {row.materialNumber} · {row.competitorCode}
            </Ltr>
          </span>
        )}
      </td>
      <td className={td}>
        <div className="font-medium">{t(`decisions.history.decision.${row.decision}`, { defaultValue: row.decision })}</div>
        {row.reason && <bdi>{reasonName(row.reason.nameEn, row.reason.nameAr, i18n.language) || row.reason.reasonCode}</bdi>}
        {row.gapPercent !== null && (
          <div className="text-muted-foreground">{t('decisions.history.gap', { gap: fsi(formatGapPercent(row.gapPercent)) })}</div>
        )}
        {row.note && (
          <div>
            <span className="text-muted-foreground">{t('decisions.note')} </span>
            <bdi>{row.note}</bdi>
          </div>
        )}
      </td>
      <td className={td}>
        {row.recommendedPrice !== null && (
          <div>
            <span className="text-muted-foreground">{t('decisions.priceSet.proposed')} </span>
            <Ltr>{money(row.recommendedPrice)}</Ltr>
          </div>
        )}
        {row.priceSet !== null && (
          <div>
            <span className="text-muted-foreground">{t('decisions.priceSet.set')} </span>
            <Ltr>{money(row.priceSet)}</Ltr>
          </div>
        )}
      </td>
      <td className={td}>
        {row.result && (
          <div data-history-result={row.result.state}>
            {t(`decisions.history.result.${row.result.state}`, { day: fsi(dayOf(row.result.dueDay)), defaultValue: row.result.state })}
            {row.result.reason && (
              <div className="text-muted-foreground">
                {t(`decisions.measure.notMeasurable.${row.result.reason}`, { defaultValue: t('decisions.measure.notMeasurable.unknown') })}
              </div>
            )}
            {row.result.state === 'MEASURED' && <div className="text-muted-foreground">{t('decisions.measure.readingShort')}</div>}
          </div>
        )}
      </td>
      <td className={td} data-history-who={who.kind}>
        {who.kind === 'name' ? <bdi>{who.name}</bdi> : t(`decisions.role.${who.role}`, { defaultValue: t('decisions.role.OTHER') })}
      </td>
    </tr>
  )
}

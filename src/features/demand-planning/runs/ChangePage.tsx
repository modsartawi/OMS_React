import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { apiErrorMessage } from '@/core/api'
import type { DpChangeRequest, DpRequestRule } from '@/core/models/demand-planning-changes'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import { useSession } from '@/core/session'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { formatPair, formatRange, fsi } from '@/core/util/bidi'
import { canApproveMasters, canApproveMastersAbove, canOpenDemandPlanning } from './access'
import { useChangeText } from './change-text'
import { decisionRefusal, decisionRights, effectPollMs, effectView, refusalError, stampOf, type EffectView } from './changes'
import { CHANGES_KEY, changesApi } from './changes-api'
import { num } from './DpGrid'
import { proposalOf, type ProposalView } from './proposal-source'
import { sinceDay, untilDay } from './rule-days'
import { switchedOff, dayOf } from './supply'

const NS = 'demand-planning-runs'

/**
 * One change request (oms 1033, BackOffice 4730 / 4731): its change, its reason and its effect on the next order — units
 * added and removed, value at cost, the stores that order more, unchanged, how much the warehouse can cover, the day it was
 * computed, with "compute again". Polled while the effect is computed; a failed computation says why.
 *
 * Approve, or refuse with a reason: only with `DemandPlanningMasters:02` (+ `06` for a category-level request), never to the
 * author. A request decided by someone else while the page is open (`DP-CR-DECIDED`) is read again and shown as decided.
 * Behind `DemandPlanning:03`.
 */
export default function ChangePage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('change.title')} subtitle={t('change.subtitle')}>
      <Change />
    </ScreenGate>
  )
}

function Change() {
  const { t } = useTranslation(NS)
  const { requestId = '' } = useParams()
  const key = [...CHANGES_KEY, 'one', requestId]
  const request = useQuery({
    queryKey: key,
    queryFn: () => changesApi.get(requestId),
    retry: false,
    refetchInterval: (q) => (q.state.data ? effectPollMs(q.state.data) : false),
  })

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-change={requestId}>
      <Link to="/demand-planning/changes" className="text-xs text-muted-foreground hover:underline">
        {t('change.back')}
      </Link>
      {request.isPending && <p className="text-sm text-muted-foreground">{t('change.loading')}</p>}
      {switchedOff(request.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-change-off="">
          {t('changes.off')}
        </p>
      ) : (
        request.isError && <ErrorBanner className="p-2.5" title={t('change.failedTitle')} message={apiErrorMessage(request.error, t('change.failed'))} />
      )}
      {request.data && <Request request={request.data} />}
    </div>
  )
}

function Request({ request }: { request: DpChangeRequest }) {
  const { t } = useTranslation(NS)
  const text = useChangeText()
  const state = request.state
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold">{t('change.heading', { id: fsi(request.requestId) })}</h2>
        <span data-dp-change-state={state}>
          <StatusBadge sev={state === 'approved' ? 'ok' : state === 'refused' ? 'bad' : 'warn'}>{t(`change.state.${state}`, { defaultValue: state })}</StatusBadge>
        </span>
        <span className="text-sm text-muted-foreground">
          {t('changes.changeOf', { kind: text.kind(request.changeKind), action: t(`changes.action.${request.action}`, { defaultValue: request.action }) })}
        </span>
      </header>

      <section className="grid gap-2 rounded-lg border border-border bg-card p-3 text-sm sm:grid-cols-2">
        <Fact label={t('change.reason')}>
          <bdi>{request.reason}</bdi>
        </Fact>
        <Fact label={t('change.asked')}>
          {t('change.by', { user: fsi(request.createdBy), at: fsi(stampOf(request.addedTime)) })}
        </Fact>
        <Fact label={t('change.approver')}>
          {t(`masterChange.approver.${request.approver}`, { defaultValue: request.approver })}
          {' · '}
          {t('change.stores', { count: request.storesInScope })}
        </Fact>
        {state !== 'waiting' && (
          <Fact label={t(`change.decidedLabel.${state}`, { defaultValue: state })}>
            <span data-dp-change-decided-by={request.decidedBy}>{t('change.by', { user: fsi(request.decidedBy), at: fsi(stampOf(request.decidedTime)) })}</span>
          </Fact>
        )}
        {state === 'refused' && request.refusalReason && (
          <Fact label={t('change.refusalReason')}>
            <bdi>{request.refusalReason}</bdi>
          </Fact>
        )}
      </section>

      <Proposal request={request} />

      <section className="flex flex-col gap-1 text-sm" data-dp-change-rules="">
        <h3 className="font-semibold">{t('change.rules')}</h3>
        {request.rules.map((rule) => (
          <RuleLine key={rule.ruleId} rule={rule} />
        ))}
        {request.target && (
          <p data-dp-change-target={request.target.ruleId}>
            {t(`change.target.${request.action}`, { day: fsi(dayOf(request.endDate)), defaultValue: '' })} <RuleText rule={request.target} />
          </p>
        )}
      </section>

      <Effect request={request} />
      <Decision request={request} />
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span>{children}</span>
    </div>
  )
}

function RuleText({ rule }: { rule: DpRequestRule }) {
  const text = useChangeText()
  const shape = {
    kind: rule.kind,
    storeScope: rule.storeScope,
    storeKey: rule.storeKey,
    itemScope: rule.itemScope,
    itemKey: rule.itemKey,
    from: sinceDay(rule.fromDate),
    to: untilDay(rule.toDate),
    value: rule.value,
  }
  const value = text.value(shape)
  return (
    <span data-dp-change-rule={rule.ruleId}>
      {text.kind(rule.kind)}
      {' · '}
      <bdi>{text.what(shape)}</bdi>
      {' · '}
      <bdi>{text.where(shape)}</bdi>
      {' · '}
      <Ltr>{text.period(shape)}</Ltr>
      {value && (
        <>
          {' · '}
          <bdi>{value}</bdi>
        </>
      )}
    </span>
  )
}

function RuleLine({ rule }: { rule: DpRequestRule }) {
  return (
    <p>
      <RuleText rule={rule} />
    </p>
  )
}

function Effect({ request }: { request: DpChangeRequest }) {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const e = effectView(request)
  const recompute = useMutation({
    mutationFn: () => changesApi.recompute(request.requestId),
    onSuccess: (fresh) => queryClient.setQueryData([...CHANGES_KEY, 'one', request.requestId], fresh),
  })
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-sm" data-dp-change-effect={e.status}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t('change.effect.title')}</h3>
        {request.state === 'waiting' && e.status !== 'computing' && (
          <Button variant="secondary" disabled={recompute.isPending} onClick={() => recompute.mutate()} data-dp-change-recompute="">
            {recompute.isPending ? t('change.effect.recomputing') : t('change.effect.recompute')}
          </Button>
        )}
      </div>
      {e.status === 'computing' && (
        <p className="text-muted-foreground" role="status" data-dp-change-computing="">
          {t('change.effect.computing')}
        </p>
      )}
      {e.status === 'notComputed' && <p className="text-muted-foreground">{t('change.effect.notComputed')}</p>}
      {e.status === 'failed' && (
        <ErrorBanner className="p-2.5" title={t('change.effect.failedTitle')} message={e.error || t('change.effect.failedNoReason')} />
      )}
      {e.status === 'done' && <EffectFigures e={e} />}
      {recompute.isError && <ErrorBanner className="p-2.5" title={t('change.effect.recomputeFailed')} message={apiErrorMessage(recompute.error, t('change.failed'))} />}
    </section>
  )
}

function EffectFigures({ e }: { e: EffectView }) {
  const { t } = useTranslation(NS)
  const signed = (n: number) => (n > 0 ? `+${num(n)}` : num(n))
  const figures: [string, string][] = [
    ['net', signed(e.net)],
    ['unitsAdded', num(e.unitsAdded)],
    ['unitsRemoved', num(e.unitsRemoved)],
    ['valueAdded', num(e.valueAdded, 2)],
    ['valueRemoved', num(e.valueRemoved, 2)],
    ['storesMore', num(e.storesMore)],
    ['storesLess', num(e.storesLess)],
    ['storesUnchanged', num(e.storesUnchanged)],
    ['storesWithoutRun', num(e.storesWithoutRun)],
  ]
  return (
    <>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {figures.map(([k, v]) => (
          <div key={k} className="flex flex-col" data-dp-change-figure={k}>
            <dt className="text-xs text-muted-foreground">{t(`change.effect.${k}`)}</dt>
            <dd className="font-semibold">
              <Ltr>{v}</Ltr>
            </dd>
          </div>
        ))}
      </dl>
      <p data-dp-change-warehouse="">
        {e.warehousePercent == null ? t('change.effect.warehouseNone') : t('change.effect.warehouse', { percent: fsi(String(e.warehousePercent)) })}
      </p>
      {e.sampled && <p className="text-xs text-muted-foreground">{t('change.effect.sampled', { computed: fsi(String(e.storesComputed)), scope: fsi(String(e.storesInScope)) })}</p>}
      <p className="text-xs text-muted-foreground">{t('change.effect.computed', { day: fsi(e.day), at: fsi(e.computedAt) })}</p>
    </>
  )
}

function Decision({ request }: { request: DpChangeRequest }) {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const permissions = usePermissions()
  const user = useSession((s) => s.userId) ?? ''
  const rights = decisionRights(request, { user, canApprove: canApproveMasters(permissions), canApproveAbove: canApproveMastersAbove(permissions) })
  const [refusing, setRefusing] = useState(false)
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const [decidedElsewhere, setDecidedElsewhere] = useState(false)
  const key = [...CHANGES_KEY, 'one', request.requestId]

  const settle = async (fresh: DpChangeRequest | null) => {
    if (fresh) queryClient.setQueryData(key, fresh)
    await queryClient.invalidateQueries({ queryKey: CHANGES_KEY })
  }
  const onError = async (err: unknown) => {
    // Decided by someone else while the page was open: read it again, and it shows as decided (never approved twice).
    if (decisionRefusal(err) === 'decided') {
      setDecidedElsewhere(true)
      await settle(null)
    }
  }
  const approve = useMutation({
    mutationFn: () => changesApi.approve(request.requestId),
    onSuccess: async (fresh) => {
      notify.success(t('change.decision.approvedToast', { id: fsi(fresh.requestId) }))
      await settle(fresh)
    },
    onError,
  })
  const refuse = useMutation({
    mutationFn: () => changesApi.refuse(request.requestId, reason.trim()),
    onSuccess: async (fresh) => {
      notify.success(t('change.decision.refusedToast', { id: fsi(fresh.requestId) }))
      setRefusing(false)
      await settle(fresh)
    },
    onError,
  })
  const failed = approve.error ?? refuse.error
  const refusal = failed ? decisionRefusal(failed) : null
  const busy = approve.isPending || refuse.isPending
  const missing = refusalError(reason)

  const submitRefusal = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!missing) refuse.mutate()
  }

  if (decidedElsewhere && request.state !== 'waiting')
    return (
      <p className="rounded-lg border border-border bg-card p-3 text-sm" role="status" data-dp-change-decided-elsewhere="">
        {t('change.decision.decidedElsewhere', { user: fsi(request.decidedBy), state: t(`change.state.${request.state}`, { defaultValue: request.state }) })}
      </p>
    )
  if (!rights.canDecide)
    return rights.why === 'decided' || !permissions.settled ? null : (
      <p className="text-xs text-muted-foreground" data-dp-change-no-decision={rights.why ?? ''}>
        {t(`change.decision.no.${rights.why}`)}
      </p>
    )

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-sm" data-dp-change-decision="">
      <h3 className="font-semibold">{t('change.decision.title')}</h3>
      {!refusing ? (
        <div className="flex gap-2">
          <Button disabled={busy} onClick={() => approve.mutate()} data-dp-change-approve="">
            {approve.isPending ? t('change.decision.approving') : t('change.decision.approve')}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setRefusing(true)} data-dp-change-refuse="">
            {t('change.decision.refuse')}
          </Button>
        </div>
      ) : (
        <form className="flex flex-col gap-2" onSubmit={submitRefusal} noValidate data-dp-change-refuse-form="">
          <Field label={t('change.decision.reason')} error={tried && missing ? t('change.decision.reasonNeeded') : undefined}>
            <Textarea rows={2} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} data-dp-change-refuse-reason="" />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} data-dp-change-refuse-send="">
              {refuse.isPending ? t('change.decision.refusing') : t('change.decision.send')}
            </Button>
            <Button variant="ghost" onClick={() => setRefusing(false)}>
              {t('change.decision.cancel')}
            </Button>
          </div>
        </form>
      )}
      {failed != null && refusal !== 'decided' && (
        <ErrorBanner
          className="p-2.5"
          title={t('change.decision.failedTitle')}
          message={refusal ? t(`change.decision.refusal.${refusal}`) : apiErrorMessage(failed, t('change.failed'))}
        />
      )}
    </section>
  )
}

const signed = (value: number) => `${value > 0 ? '+' : ''}${num(value, 2)}`

/**
 * What proposed the request (spec 4791, tickets 4795 / 4797 / 4798): its source, and the figures behind it — the bench's score
 * (today's calculation against the proposal over the last period) for cover targets; the factor and the event's or the
 * promotion's figures for an uplift. Not drawn for a person's request.
 */
function Proposal({ request }: { request: DpChangeRequest }) {
  const { t } = useTranslation(NS)
  const text = useChangeText()
  const p = proposalOf(request)
  if (!p) return null
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-sm" data-dp-change-source={p.source}>
      <h3 className="font-semibold">{t('change.source.title')}</h3>
      <p className="text-xs text-muted-foreground">{t('change.source.hint')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Fact label={t('change.source.source')}>{text.proposedBy(p)}</Fact>
        {p.ref && (
          <Fact label={t('change.source.ref')}>
            <Ltr>{p.ref}</Ltr>
          </Fact>
        )}
        {p.storeItems != null && (
          <Fact label={t('change.source.storeItems')}>
            <Ltr>{num(p.storeItems)}</Ltr>
          </Fact>
        )}
        {p.factorPercent != null && (
          <Fact label={t('change.source.factor')}>
            <span data-dp-change-factor="">{t('change.source.factorValue', { value: fsi(t('changes.basis.percent', { value: signed(p.factorPercent) })) })}</span>
          </Fact>
        )}
        <ProposalEvent p={p} />
        <ProposalPromotion p={p} />
      </div>
      <ProposalBench p={p} />
      {p.note && (
        <Fact label={t('change.source.note')}>
          <bdi data-dp-change-bench-note="">{p.note}</bdi>
        </Fact>
      )}
    </section>
  )
}

function ProposalBench({ p }: { p: ProposalView }) {
  const { t } = useTranslation(NS)
  if (p.source !== 'cover-targets') return null
  const b = p.bench
  if (!b) return <p data-dp-change-bench="none">{t('change.source.noBench')}</p>
  const rows: [string, string, string][] = [
    ['emptyShelfDays', num(b.emptyShelfToday), num(b.emptyShelfProposed)],
    ['stockDays', num(b.stockDaysToday, 1), num(b.stockDaysProposed, 1)],
    ['unitsShort', num(b.unitsShortToday), num(b.unitsShortProposed)],
    ['stockValueAvg', num(b.stockValueToday), num(b.stockValueProposed)],
  ]
  return (
    <div className="flex flex-col gap-1" data-dp-change-bench="score">
      <h4 className="text-xs font-semibold">
        {b.from ? t('change.source.benchTitle', { from: fsi(b.from), to: fsi(b.to) }) : t('change.source.benchTitleNoPeriod')}
      </h4>
      <table className="w-full max-w-xl text-sm">
        <caption className="sr-only">{t('change.source.benchCaption')}</caption>
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th scope="col" className="py-1 text-start font-medium">
              {t('change.source.benchFigure')}
            </th>
            <th scope="col" className="py-1 text-end font-medium">
              {t('change.source.benchToday')}
            </th>
            <th scope="col" className="py-1 text-end font-medium">
              {t('change.source.benchProposed')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([metric, today, proposed]) => (
            <tr key={metric} className="border-b border-border/40" data-dp-change-bench-row={metric}>
              <th scope="row" className="py-1 text-start font-normal">
                {t(`bench.metric.${metric}`)}
              </th>
              <td className="py-1 text-end tabular-nums">
                <Ltr>{today}</Ltr>
              </td>
              <td className="py-1 text-end tabular-nums">
                <Ltr>{proposed}</Ltr>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ProposalEvent({ p }: { p: ProposalView }) {
  const { t } = useTranslation(NS)
  const e = p.event
  if (!e) return null
  return (
    <>
      <Fact label={t('change.source.event')}>
        <bdi data-dp-change-event="">{p.subject}</bdi>
      </Fact>
      <Fact label={t('change.source.eventDays')}>
        <Ltr>{formatRange(e.from, e.to)}</Ltr>
      </Fact>
      <Fact label={t('change.source.eventLast')}>
        <Ltr>{formatRange(e.lastFrom, e.lastTo)}</Ltr>
      </Fact>
      <Fact label={t('change.source.eventDaily')}>
        {t('change.source.eventDailyValue', { during: fsi(num(e.eventDailySale, 2)), before: fsi(num(e.beforeDailySale, 2)) })}
      </Fact>
      <Fact label={t('change.source.eventOutOfStock')}>
        <Ltr>{num(e.outOfStockDays)}</Ltr>
      </Fact>
      <Fact label={t('change.source.eventWhere')}>
        {t('change.source.eventWhereValue', { category: fsi(e.category), cluster: fsi(e.cluster), stores: fsi(e.stores) })}
      </Fact>
    </>
  )
}

function ProposalPromotion({ p }: { p: ProposalView }) {
  const { t } = useTranslation(NS)
  const promo = p.promotion
  if (!promo) return null
  return (
    <>
      <Fact label={t('change.source.promotion')}>
        <span data-dp-change-promotion={promo.number}>
          <Ltr>{formatPair(promo.number, promo.name)}</Ltr>
        </span>
      </Fact>
      <Fact label={t('change.source.promotionDays')}>
        <Ltr>{formatRange(promo.from, promo.to)}</Ltr>
      </Fact>
      <Fact label={t('change.source.promotionStores')}>
        {promo.allStores ? t('change.source.promotionAllStores', { stores: fsi(promo.stores) }) : <Ltr>{num(promo.stores)}</Ltr>}
      </Fact>
      <Fact label={t('change.source.promotionPast')}>
        {promo.past.length === 0 ? (
          t('change.source.promotionNoPast')
        ) : (
          <ul className="flex flex-col gap-0.5">
            {promo.past.map((x) => (
              <li key={x.number} data-dp-change-past={x.number}>
                <Ltr>{formatPair(x.number, x.name)}</Ltr>{' '}
                {t('change.source.promotionPastValue', {
                  change: fsi(t('changes.basis.percent', { value: signed(x.changePercent) })),
                  from: fsi(x.from),
                  to: fsi(x.to),
                })}
              </li>
            ))}
          </ul>
        )}
      </Fact>
    </>
  )
}

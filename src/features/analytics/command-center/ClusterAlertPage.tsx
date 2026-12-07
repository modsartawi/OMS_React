import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { homeHref, storeProfileHref } from '@/core/command-center-routes'
import {
  CLUSTER_ACCEPT_NOTE_MAX,
  CLUSTER_DISMISS_NOTE_MAX,
  CLUSTER_DISMISS_REASONS,
  CLUSTER_QUIET_MONTHS,
  type CcClusterAlertAcceptBody,
  type CcClusterAlertDetail,
  type CcClusterAlertDismissBody,
  type CcClusterAlertEffect,
  type CcClusterAlertEvent,
  type CcClusterAlertItem,
  type CcClusterAlertMeasure,
  type CcClusterAlertRow,
  type CcClusterAlertStepRow,
} from '@/core/models/cluster-alert'
import type { CcLang } from '@/core/models/command-center'
import { saysIn } from '@/core/rules/sentence'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { formatCount, formatPair, formatRange, fsi } from '@/core/util/bidi'
import { CC_KEYS } from './api'
import { clusterAlertApi, clusterAlertItemsQuery, clusterAlertQuery } from './cluster-alert-api'
import { isSwitchedOff } from './cluster-alerts-api'
import { canOpenClusterAlerts, clusterAlertsNotOffered } from './cluster-alerts-access'
import {
  acceptBody,
  alertIdOf,
  decidesAlert,
  decisionRefusal,
  dismissProblem,
  isDismissReason,
  isNightActor,
  statusOf,
  whoOf,
  type DecisionRefusal,
} from './cluster-alert-view'
import { count, fixed, sar } from './format'
import type { CcT } from './lang'
import PageFrame from './PageFrame'
import QueryState from './QueryState'
import { refusalWordsIn } from './reach'

/**
 * One cluster alert (oms 1043, BackOffice spec 4756 "Web screens"): the page behind a row of the list (1042) and of the
 * store and category profiles. The store beside the typical store of its own cluster and of the proposed one; what the
 * move does to supply (every figure an estimate, warehouse stock "not known" when the server does not know it); the
 * alert's history; the decision (Accept, or Dismiss with a reason and a quiet period) for the reader who decides its
 * category; what follows an accept; and, once applied, the eight-week measure. A broken step (`kind: 'step'`, 4761) reads as
 * a step — its reason and the two typical stores — and is dismissed, never accepted (`CCALERT-424`).
 *
 * The server computes every figure and sentence; the page lays them out in the page language (`?lang=`). Behind
 * `ClusterAlerts:03` (`canOpenClusterAlerts`, the list's own gate, 1042). Who may decide is the detail's own `canDecide`
 * (fix4756: open, `ClusterAlerts:06`, and the category's manager or `:02`); the category name is the detail's too.
 */
export default function ClusterAlertPage() {
  return (
    <PageFrame
      titleKey="clusterAlert.title"
      subtitleKey="clusterAlert.subtitle"
      can={canOpenClusterAlerts}
      notOffered={clusterAlertsNotOffered}
      gateKeys="clusterAlerts.access"
    >
      {({ lang, t }) => <Alert lang={lang} t={t} />}
    </PageFrame>
  )
}

function Alert({ lang, t }: { lang: CcLang; t: CcT }) {
  const { alertId = '' } = useParams()
  const detail = useQuery(clusterAlertQuery(alertId))
  // The routes are absent while the cluster alerts (or cluster fit) are off: a bare 404 says so, as the list does — not
  // "could not be loaded" (an unknown alert is `CCALERT-404`, a refusal with its own words).
  if (detail.isError && isSwitchedOff(detail.error))
    return (
      <p className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm" data-cc-alerts-off>
        {t('clusterAlerts.off')}
      </p>
    )
  return (
    <QueryState query={detail} loading={t('clusterAlert.loading')} failed={t('clusterAlert.loadFailed')} lang={lang}>
      {(data) => (
        <AlertBody
          detail={data}
          category={data.category ? formatPair(data.category, data.categoryName) : ''}
          canDecide={decidesAlert(data)}
          lang={lang}
          t={t}
        />
      )}
    </QueryState>
  )
}

const box = 'flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4'

/** A server stamp (`yyyy-MM-ddTHH:mm:ss`, local) to the minute. */
const stamp = (at: string): string => at.replace('T', ' ').slice(0, 16)

/** A change in percent, signed (`+15.0%`). */
const pct = (value: number | null, t: CcT): string =>
  value === null ? '' : t('format.percent', { value: `${value > 0 ? '+' : ''}${fixed(value, 1)}` })

/** A figure, or "not known" when the server does not know it (never 0). */
function Figure({ text, t }: { text: string; t: CcT }) {
  return text ? (
    <Ltr>{text}</Ltr>
  ) : (
    <span className="text-muted-foreground" data-cc-not-known>
      {t('clusterAlert.notKnown')}
    </span>
  )
}

/** A term and its figure. */
function Fact({ label, children, name }: { label: string; children: ReactNode; name: string }) {
  return (
    <div className="contents" data-cc-alert-fact={name}>
      <dt className="text-muted-foreground">
        <bdi>{label}</bdi>
      </dt>
      <dd className="text-end tabular-nums">{children}</dd>
    </div>
  )
}

const facts = 'grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm'

export function AlertBody({
  detail,
  category,
  canDecide,
  lang,
  t,
}: {
  detail: CcClusterAlertDetail
  category: string
  canDecide: boolean
  lang: CcLang
  t: CcT
}) {
  const { alert, step } = detail
  const alertId = alertIdOf(detail)
  const status = statusOf(detail)
  return (
    <div className="flex flex-col gap-4" data-cc-alert={alertId} data-cc-alert-status={status}>
      {alert ? <Header alert={alert} category={category} lang={lang} t={t} /> : step && <StepHeader step={step} category={category} lang={lang} t={t} />}
      <div className="grid gap-4 lg:grid-cols-2">
        {alert ? <Beside alert={alert} t={t} /> : step && <Step step={step} t={t} />}
        <Decision detail={detail} canDecide={canDecide} lang={lang} t={t} />
        {alert && <Effect alertId={alertId} effect={detail.effect} lang={lang} t={t} />}
        {detail.measure && <Measure measure={detail.measure} lang={lang} t={t} />}
        <History events={detail.events} t={t} />
      </div>
    </div>
  )
}

/** The trail back to the command center home. */
function Trail({ lang, t }: { lang: CcLang; t: CcT }) {
  return (
    <nav className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground" aria-label={t('clusterAlert.trail')}>
      <Link to={homeHref({ lang })} className="text-primary underline-offset-2 hover:underline">
        {t('title')}
      </Link>
    </nav>
  )
}

/** The category, code and name, as the detail names it — to every reader. */
function CategoryName({ category }: { category: string }) {
  return category ? (
    <span className="text-sm font-normal" data-cc-alert-category>
      <Ltr>{category}</Ltr>
    </span>
  ) : null
}

/** A broken step's head: the category, the step, its state and the night's reason. */
function StepHeader({ step, category, lang, t }: { step: CcClusterAlertStepRow; category: string; lang: CcLang; t: CcT }) {
  return (
    <header className="flex flex-col gap-1">
      <Trail lang={lang} t={t} />
      <h2 className="flex flex-wrap items-baseline gap-x-2 text-lg font-semibold tracking-tight">
        <span>{t('clusterAlert.step.kind')}</span>
        <CategoryName category={category} />
      </h2>
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="rounded-md border border-border/60 px-2 py-0.5 text-xs font-medium" data-cc-alert-state>
          {t(`clusterAlert.status.${step.status}`, { defaultValue: step.status })}
        </span>
        <span>{t('clusterAlert.step.between', { from: fsi(String(step.stepFrom)), to: fsi(String(step.stepTo)) })}</span>
      </p>
      <p className="text-sm" data-cc-alert-reason>
        <bdi>{saysIn(step.reason, lang)}</bdi>
      </p>
    </header>
  )
}

/** A broken step's figures: the typical store of the lower cluster against the upper one, and for how long. */
function Step({ step, t }: { step: CcClusterAlertStepRow; t: CcT }) {
  const cluster = (n: number) => fsi(String(n))
  return (
    <section className={box} data-cc-alert-step>
      <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.step.title')}</h3>
      <dl className={facts}>
        <Fact name="lower" label={t('clusterAlert.beside.typical', { cluster: cluster(step.stepFrom) })}>
          <Figure text={sar(step.lowerMedianSar, t)} t={t} />
        </Fact>
        <Fact name="upper" label={t('clusterAlert.beside.typical', { cluster: cluster(step.stepTo) })}>
          <Figure text={sar(step.upperMedianSar, t)} t={t} />
        </Fact>
        <Fact name="upperStores" label={t('clusterAlert.step.upperStores', { cluster: cluster(step.stepTo) })}>
          <Figure text={count(step.upperClusterStores)} t={t} />
        </Fact>
      </dl>
      <p className="text-xs text-muted-foreground">
        {t('clusterAlert.step.nights', { broken: fsi(count(step.nightsBroken)), counted: fsi(count(step.nightsCounted)) })}
      </p>
      <p className="text-xs text-muted-foreground">{t('clusterAlert.step.rule')}</p>
    </section>
  )
}

function Header({ alert, category, lang, t }: { alert: CcClusterAlertRow; category: string; lang: CcLang; t: CcT }) {
  const outcome = saysIn(alert.outcome, lang)
  return (
    <header className="flex flex-col gap-1">
      <Trail lang={lang} t={t} />
      <h2 className="flex flex-wrap items-baseline gap-x-2 text-lg font-semibold tracking-tight">
        {alert.store ? (
          <Link to={storeProfileHref(alert.store, { lang })} className="text-primary underline-offset-2 hover:underline">
            <Ltr>{alert.store}</Ltr>
          </Link>
        ) : null}
        {alert.storeName && (
          <span className="text-sm font-normal text-muted-foreground">
            <bdi>{alert.storeName}</bdi>
          </span>
        )}
        <CategoryName category={category} />
      </h2>
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="rounded-md border border-border/60 px-2 py-0.5 text-xs font-medium" data-cc-alert-state>
          {t(`clusterAlert.status.${alert.status}`, { defaultValue: alert.status })}
        </span>
        {alert.direction && (
          <span data-cc-alert-move={alert.direction}>
            {t(`clusterAlert.move.${alert.direction}`, { from: fsi(String(alert.clusterFrom)), to: fsi(String(alert.clusterTo)) })}
          </span>
        )}
      </p>
      <p className="text-sm" data-cc-alert-reason>
        <bdi>{saysIn(alert.reason, lang)}</bdi>
      </p>
      {outcome && (
        <p className="text-sm text-muted-foreground" data-cc-alert-outcome>
          <bdi>{outcome}</bdi>
        </p>
      )}
    </header>
  )
}

/** The store beside the typical store of its own cluster and of the proposed one, and how long it has been off. */
function Beside({ alert, t }: { alert: CcClusterAlertRow; t: CcT }) {
  const cluster = (n: number) => fsi(String(n))
  return (
    <section className={box} data-cc-alert-beside>
      <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.beside.title')}</h3>
      <dl className={facts}>
        <Fact name="store" label={t('clusterAlert.beside.store', { store: fsi(alert.store) })}>
          <Figure text={sar(alert.salesSar, t)} t={t} />
        </Fact>
        <Fact name="own" label={t('clusterAlert.beside.typical', { cluster: cluster(alert.clusterFrom) })}>
          <Figure text={sar(alert.ownMedianSar, t)} t={t} />
        </Fact>
        <Fact name="proposed" label={t('clusterAlert.beside.typical', { cluster: cluster(alert.clusterTo) })}>
          <Figure text={sar(alert.proposedMedianSar, t)} t={t} />
        </Fact>
        <Fact name="worth" label={t('clusterAlert.beside.worth')}>
          <Figure text={sar(alert.worthSarPerYear, t)} t={t} />
        </Fact>
      </dl>
      <p className="text-xs text-muted-foreground">
        {t('clusterAlert.beside.nights', {
          weeks: fsi(count(alert.weeks)),
          off: fsi(count(alert.nightsOff)),
          counted: fsi(count(alert.nightsCounted)),
        })}
      </p>
      <p className="text-xs text-muted-foreground">{t('clusterAlert.beside.basis')}</p>
    </section>
  )
}

/** The effect's figures by direction, in the server's field names. */
const EFFECT_FIGURES = { up: ['items', 'firstOrderSar', 'warehouseInStock'], down: ['items', 'storeStockSar'] } as const

function effectText(effect: CcClusterAlertEffect, key: string, t: CcT): string {
  switch (key) {
    case 'items':
      return count(effect.items)
    case 'firstOrderSar':
      return sar(effect.firstOrderSar, t)
    case 'storeStockSar':
      return sar(effect.storeStockSar, t)
    case 'warehouseInStock':
      return effect.warehouseInStock === null ? '' : count(effect.warehouseInStock)
    default:
      return ''
  }
}

/**
 * What the move does to supply. Every figure carries the word estimate: the server's own labels say it, and the page's
 * fallback and column labels do too.
 */
function Effect({ alertId, effect, lang, t }: { alertId: string; effect: CcClusterAlertEffect | null; lang: CcLang; t: CcT }) {
  const [all, setAll] = useState(false)
  const items = useQuery({ ...clusterAlertItemsQuery(alertId), enabled: all })
  if (!effect)
    return (
      <section className={box} data-cc-alert-effect="none">
        <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.effect.title')}</h3>
        <p className="text-sm text-muted-foreground">{t('clusterAlert.effect.none')}</p>
      </section>
    )
  const up = effect.direction === 'up'
  const keys = up ? EFFECT_FIGURES.up : EFFECT_FIGURES.down
  return (
    <section className={`${box} lg:col-span-2`} data-cc-alert-effect={effect.direction}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.effect.title')}</h3>
        <span className="text-xs text-muted-foreground">{t('clusterAlert.effect.night', { night: fsi(effect.night) })}</span>
      </div>
      <p className="text-xs text-muted-foreground" data-cc-alert-estimate>
        <bdi>{saysIn(effect.estimate, lang) || t('clusterAlert.effect.estimate')}</bdi>
      </p>
      <dl className={facts}>
        {keys.map((key) => (
          <Fact key={key} name={key} label={saysIn(effect.labels[key], lang) || t(`clusterAlert.effect.label.${key}`)}>
            <Figure text={effectText(effect, key, t)} t={t} />
          </Fact>
        ))}
      </dl>
      {all && items.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t('clusterAlert.effect.loadingAll')}
        </p>
      ) : all && items.isError ? (
        <ErrorBanner message={refusalWordsIn(items.error, lang) || apiErrorMessage(items.error, t('clusterAlert.effect.allFailed'))} />
      ) : (
        <ItemTable items={all && items.data ? items.data.items : effect.topItems} up={up} t={t} />
      )}
      {!all && effect.items > effect.topItems.length && (
        <div>
          <Button variant="link" onClick={() => setAll(true)} data-cc-alert-all-items>
            {t('clusterAlert.effect.all', { items: fsi(count(effect.items)) })}
          </Button>
        </div>
      )}
    </section>
  )
}

function ItemTable({ items, up, t }: { items: CcClusterAlertItem[]; up: boolean; t: CcT }) {
  if (items.length === 0) return null
  const head = 'px-2 py-1.5 font-medium'
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" data-cc-alert-items>
        <thead>
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            <th scope="col" className={`${head} text-end`}>{t('clusterAlert.items.rank')}</th>
            <th scope="col" className={`${head} text-start`}>{t('clusterAlert.items.item')}</th>
            <th scope="col" className={`${head} text-end`}>{t('clusterAlert.items.grade')}</th>
            <th scope="col" className={`${head} text-end`}>{t(up ? 'clusterAlert.items.firstOrder' : 'clusterAlert.items.storeStock')}</th>
            {up && <th scope="col" className={`${head} text-end`}>{t('clusterAlert.items.warehouse')}</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.item} className="border-b border-border/40 last:border-b-0" data-cc-alert-item={item.item}>
              <td className="px-2 py-1.5 text-end tabular-nums"><Ltr>{count(item.rank)}</Ltr></td>
              <td className="px-2 py-1.5 text-start">
                <Ltr>{item.item}</Ltr> <bdi>{item.itemName}</bdi>
              </td>
              <td className="px-2 py-1.5 text-end tabular-nums"><Ltr>{count(item.grade)}</Ltr></td>
              <td className="px-2 py-1.5 text-end tabular-nums"><Ltr>{sar(item.valueSar, t)}</Ltr></td>
              {up && (
                <td className="px-2 py-1.5 text-end tabular-nums">
                  <Figure text={item.warehouseUnits === null ? '' : count(item.warehouseUnits)} t={t} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A reason code in words: a dismissal's or the night's; an unknown code as sent. */
const reasonWords = (reason: string, t: CcT): string =>
  isDismissReason(reason)
    ? t(`clusterAlert.dismiss.reason.${reason}`)
    : t(`clusterAlert.endReason.${reason}`, { defaultValue: reason })

function History({ events, t }: { events: CcClusterAlertEvent[]; t: CcT }) {
  return (
    <section className={`${box} lg:col-span-2`} data-cc-alert-history>
      <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.history.title')}</h3>
      <ol className="flex flex-col gap-1 text-sm">
        {events.map((event, i) => (
          <li key={i} className="flex flex-wrap items-baseline gap-x-2" data-cc-alert-event={event.eventType}>
            <span className="text-xs text-muted-foreground tabular-nums">
              <Ltr>{stamp(event.eventAt)}</Ltr>
            </span>
            <span className="font-medium">{t(`clusterAlert.event.${event.eventType}`, { defaultValue: event.eventType })}</span>
            <span className="text-xs text-muted-foreground">
              {isNightActor(event.eventBy)
                ? t('clusterAlert.history.byNight')
                : t('clusterAlert.history.by', { by: fsi(whoOf(event.eventByName, event.eventBy)) })}
            </span>
            {event.reason && <span>{reasonWords(event.reason, t)}</span>}
            {event.note && (
              <span className="text-muted-foreground">
                <bdi>{event.note}</bdi>
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

/**
 * A decision settled: the page reads the alert again (and the lists that hold it). A refusal because the alert moved on
 * — someone else decided it, or the night changed it — reads it again too, and says so.
 */
export function settleDecision(client: QueryClient, err: unknown | null): DecisionRefusal | null {
  const refusal = err == null ? null : decisionRefusal(err)
  if (err == null || refusal) void client.invalidateQueries({ queryKey: CC_KEYS.all })
  return refusal
}

function Decision({ detail, canDecide, lang, t }: { detail: CcClusterAlertDetail; canDecide: boolean; lang: CcLang; t: CcT }) {
  const client = useQueryClient()
  const alertId = alertIdOf(detail)
  const [refusal, setRefusal] = useState<DecisionRefusal | null>(null)
  const decide = useMutation({
    mutationFn: (job: { accept: CcClusterAlertAcceptBody } | { dismiss: CcClusterAlertDismissBody }) =>
      'dismiss' in job ? clusterAlertApi.dismiss(alertId, job.dismiss) : clusterAlertApi.accept(alertId, job.accept),
    onMutate: () => setRefusal(null),
    onSuccess: () => settleDecision(client, null),
    onError: (err) => setRefusal(settleDecision(client, err)),
  })
  const failed = decide.isError && !refusal ? refusalWordsIn(decide.error, lang) || apiErrorMessage(decide.error, t('clusterAlert.decision.failed')) : ''
  return (
    <DecisionCard
      detail={detail}
      canDecide={canDecide}
      busy={decide.isPending}
      refusal={refusal}
      failed={failed}
      onAccept={(body) => decide.mutate({ accept: body })}
      onDismiss={(body) => decide.mutate({ dismiss: body })}
      lang={lang}
      t={t}
    />
  )
}

/** The latest event of `type`: who and when. */
const lastOf = (events: CcClusterAlertEvent[], type: string) => [...events].reverse().find((e) => e.eventType === type)

/** The decision card as drawn from its state — exported for the component test. */
export function DecisionCard({
  detail,
  canDecide,
  busy,
  refusal,
  failed,
  onAccept,
  onDismiss,
  lang,
  t,
  initial,
}: {
  detail: CcClusterAlertDetail
  canDecide: boolean
  busy: boolean
  refusal: DecisionRefusal | null
  failed: string
  onAccept: (body: CcClusterAlertAcceptBody) => void
  onDismiss: (body: CcClusterAlertDismissBody) => void
  lang: CcLang
  t: CcT
  /** The form's first state (the test draws a chosen reason). */
  initial?: { reason?: string; note?: string }
}) {
  const { alert, events } = detail
  const status = statusOf(detail)
  const decided = (type: string) => {
    const event = lastOf(events, type)
    return { by: fsi(event ? whoOf(event.eventByName, event.eventBy) : ''), at: fsi(event ? stamp(event.eventAt) : '') }
  }
  return (
    <section className={box} data-cc-alert-decision={status}>
      <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.decision.title')}</h3>
      {refusal && (
        <p className="rounded-md border border-attention/40 bg-attention/10 px-3 py-2 text-sm" role="status" data-cc-alert-taken={refusal.kind}>
          {refusal.kind === 'taken'
            ? t(refusal.byNight ? 'clusterAlert.decision.takenByNight' : 'clusterAlert.decision.taken', {
                by: fsi(refusal.by),
                at: fsi(refusal.at),
                status: t(`clusterAlert.status.${refusal.status}`, { defaultValue: refusal.status }),
              })
            : t('clusterAlert.decision.changed')}
        </p>
      )}
      {failed && <ErrorBanner message={failed} />}
      {status === 'open' ? (
        canDecide ? (
          <DecisionForm busy={busy} onAccept={alert ? onAccept : null} onDismiss={onDismiss} t={t} initial={initial} />
        ) : (
          <p className="text-sm text-muted-foreground" data-cc-alert-waiting>
            {t('clusterAlert.decision.waiting')}
          </p>
        )
      ) : status === 'accepted' ? (
        <p className="text-sm" data-cc-alert-decided="accepted">
          {t('clusterAlert.decision.accepted', decided('accepted'))}
        </p>
      ) : status === 'dismissed' ? (
        <p className="text-sm" data-cc-alert-decided="dismissed">
          {t('clusterAlert.decision.dismissed', { ...decided('dismissed'), reason: reasonWords(lastOf(events, 'dismissed')?.reason ?? '', t) })}
        </p>
      ) : (
        <p className="text-sm" data-cc-alert-decided={status}>
          <bdi>{saysIn(alert?.outcome, lang) || t(`clusterAlert.status.${status}`, { defaultValue: status })}</bdi>
        </p>
      )}
      {alert && (status === 'open' || status === 'accepted') && <AfterAccept t={t} />}
    </section>
  )
}

/** What happens after an accept: the matrix team's list, the nightly follow-up, the measure eight weeks on. */
function AfterAccept({ t }: { t: CcT }) {
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground" data-cc-alert-after-accept>
      <p className="font-medium text-foreground">{t('clusterAlert.after.title')}</p>
      <ol className="list-decimal ps-4">
        <li>{t('clusterAlert.after.list')}</li>
        <li>{t('clusterAlert.after.follow')}</li>
        <li>{t('clusterAlert.after.measure')}</li>
      </ol>
    </div>
  )
}

/** The default quiet period: the middle of the three. */
const DEFAULT_QUIET = 6

export function DecisionForm({
  busy,
  onAccept,
  onDismiss,
  t,
  initial,
}: {
  busy: boolean
  /** Null for a broken step: it is dismissed, never accepted (`CCALERT-424`). */
  onAccept: ((body: CcClusterAlertAcceptBody) => void) | null
  onDismiss: (body: CcClusterAlertDismissBody) => void
  t: CcT
  initial?: { reason?: string; note?: string }
}) {
  const [reason, setReason] = useState(initial?.reason ?? '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [months, setMonths] = useState(DEFAULT_QUIET)
  // BO 4925: an accept may carry a note. Optional: blank is a plain accept; the box stops at the server's width.
  const [acceptNote, setAcceptNote] = useState('')
  const problem = dismissProblem(reason, note)
  const ready = problem === null && !busy
  return (
    <div className="flex flex-col gap-3" data-cc-alert-form>
      {onAccept && (
        <div className="flex flex-col gap-2">
          <Field
            label={
              <span className="flex items-baseline justify-between gap-2">
                {t('clusterAlert.decision.acceptNoteLabel')}
                <span className="font-normal tabular-nums text-muted-foreground">
                  <Ltr>{formatCount(acceptNote.trim().length, CLUSTER_ACCEPT_NOTE_MAX)}</Ltr>
                </span>
              </span>
            }
            hint={t('clusterAlert.decision.acceptNoteHint')}
          >
            <Textarea
              value={acceptNote}
              onChange={(e) => setAcceptNote(e.target.value)}
              rows={2}
              dir="auto"
              maxLength={CLUSTER_ACCEPT_NOTE_MAX}
              disabled={busy}
              className="w-full"
              data-cc-alert-accept-note
            />
          </Field>
          <div>
            <Button variant="primary" onClick={() => onAccept(acceptBody(acceptNote))} disabled={busy} data-cc-alert-accept>
              {busy && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
              {t('clusterAlert.decision.accept')}
            </Button>
          </div>
        </div>
      )}
      <div className={onAccept ? 'flex flex-col gap-2 border-t border-border/60 pt-3' : 'flex flex-col gap-2'}>
        <Field label={t('clusterAlert.dismiss.reasonLabel')}>
          <Select value={reason} onChange={(e) => setReason(e.target.value)} disabled={busy} required data-cc-alert-reason>
            <option value="">{t('clusterAlert.dismiss.reasonPick')}</option>
            {CLUSTER_DISMISS_REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`clusterAlert.dismiss.reason.${r}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={
            <span className="flex items-baseline justify-between gap-2">
              {t(reason === 'other' ? 'clusterAlert.dismiss.noteRequired' : 'clusterAlert.dismiss.noteLabel')}
              <span className="font-normal tabular-nums text-muted-foreground">
                <Ltr>{formatCount(note.trim().length, CLUSTER_DISMISS_NOTE_MAX)}</Ltr>
              </span>
            </span>
          }
          error={problem === 'noteTooLong' ? t('clusterAlert.dismiss.problem.noteTooLong', { max: fsi(String(CLUSTER_DISMISS_NOTE_MAX)) }) : undefined}
        >
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} dir="auto" disabled={busy} className="w-full" data-cc-alert-note />
        </Field>
        <Field label={t('clusterAlert.dismiss.quietLabel')} hint={t('clusterAlert.dismiss.quietHint')}>
          <Select value={String(months)} onChange={(e) => setMonths(Number(e.target.value))} disabled={busy} data-cc-alert-quiet>
            {CLUSTER_QUIET_MONTHS.map((m) => (
              <option key={m} value={m}>
                {t('clusterAlert.dismiss.months', { months: fsi(String(m)) })}
              </option>
            ))}
          </Select>
        </Field>
        {problem !== null && problem !== 'noteTooLong' && (
          <p className="text-xs text-muted-foreground" data-cc-alert-problem={problem}>
            {t(`clusterAlert.dismiss.problem.${problem}`)}
          </p>
        )}
        <div>
          <Button
            variant="danger-outlined"
            disabled={!ready}
            onClick={() => ready && isDismissReason(reason) && onDismiss({ reason, note: note.trim(), quietMonths: months })}
            data-cc-alert-dismiss
          >
            {t('clusterAlert.decision.dismiss')}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Once applied: the eight-week measure — waiting, measured, or not measurable (in words, never 0). */
function Measure({ measure, lang, t }: { measure: CcClusterAlertMeasure; lang: CcLang; t: CcT }) {
  const money = (v: number | null) => sar(v, t)
  const n = (v: number | null) => (v === null ? '' : count(v))
  return (
    <section className={`${box} lg:col-span-2`} data-cc-alert-measure={measure.status}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="text-sm font-semibold tracking-tight">{t('clusterAlert.measure.title')}</h3>
        <span className="text-xs text-muted-foreground">{t('clusterAlert.measure.applied', { night: fsi(measure.appliedNight) })}</span>
      </div>
      {measure.status === 'waiting' ? (
        <p className="text-sm">{t('clusterAlert.measure.waiting', { due: fsi(measure.dueNight) })}</p>
      ) : measure.status === 'not-measurable' ? (
        <p className="text-sm" data-cc-not-measurable>
          <bdi>{saysIn(measure.notMeasurable, lang) || t('clusterAlert.measure.notMeasurable')}</bdi>
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {t('clusterAlert.measure.windows', {
              before: fsi(formatRange(measure.beforeFrom, measure.beforeTo)),
              after: fsi(formatRange(measure.afterFrom, measure.afterTo)),
            })}
          </p>
          <dl className={facts}>
            <Fact name="salesBefore" label={t('clusterAlert.measure.salesBefore')}>
              <Figure text={money(measure.salesBeforeSar)} t={t} />
            </Fact>
            <Fact name="salesAfter" label={t('clusterAlert.measure.salesAfter')}>
              <Figure text={money(measure.salesAfterSar)} t={t} />
            </Fact>
            <Fact name="change" label={t('clusterAlert.measure.change')}>
              <Figure text={pct(measure.changePct, t)} t={t} />
            </Fact>
            <Fact name="peers" label={t('clusterAlert.measure.peers', { peers: fsi(n(measure.peersMeasured) || t('clusterAlert.notKnown')) })}>
              <Figure text={pct(measure.peerMedianChangePct, t)} t={t} />
            </Fact>
            {measure.joiningItems !== null && (
              <Fact name="joining" label={t('clusterAlert.measure.joining')}>
                <bdi>{t('clusterAlert.measure.joiningFigures', { items: fsi(n(measure.joiningItems)), stock: fsi(n(measure.joiningWithStock)), sold: fsi(n(measure.joiningSold)) })}</bdi>
              </Fact>
            )}
            {measure.leavingItems !== null && (
              <Fact name="leaving" label={t('clusterAlert.measure.leaving')}>
                <bdi>{t('clusterAlert.measure.leavingFigures', { items: fsi(n(measure.leavingItems)), stock: fsi(money(measure.leavingStockSar) || t('clusterAlert.notKnown')) })}</bdi>
              </Fact>
            )}
            <Fact name="stock" label={t('clusterAlert.measure.stock')}>
              <Figure
                text={measure.stockBeforeSar === null || measure.stockAfterSar === null ? '' : formatRange(money(measure.stockBeforeSar), money(measure.stockAfterSar))}
                t={t}
              />
            </Fact>
          </dl>
          <p className="text-xs text-muted-foreground">
            <bdi>{saysIn(measure.note, lang)}</bdi>
          </p>
        </>
      )}
    </section>
  )
}

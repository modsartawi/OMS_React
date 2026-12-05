import type { ReactNode } from 'react'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { CLUSTER_ALERT_TABS, clusterAlertHref, storeProfileHref, type ClusterAlertTab } from '@/core/command-center-routes'
import type {
  CcClusterAlertAcceptedMove,
  CcClusterAlertDismissedRow,
  CcClusterAlertEffectSummary,
  CcClusterAlertMeasure,
  CcClusterAlertOwnedList,
  CcClusterAlertRow,
  CcClusterAlertStepRow,
} from '@/core/models/cluster-alert'
import type { CcLang } from '@/core/models/command-center'
import { saysIn } from '@/core/rules/sentence'
import Chip from '@/core/ui/Chip'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import {
  allOf,
  byCategory,
  clusterMove,
  signedPercent,
  tabOf,
  tilesOf,
  withAll,
  withTab,
} from './cluster-alerts'
import { canOpenClusterAlerts, clusterAlertsNotOffered } from './cluster-alerts-access'
import { clusterAlertQueries, clusterAlertsApi, isSwitchedOff } from './cluster-alerts-api'
import ExportButton from './ExportButton'
import { count, sar } from './format'
import type { CcT } from './lang'
import PageFrame from './PageFrame'
import QueryState from './QueryState'

/**
 * Cluster alerts, the category manager's list (oms 1042, BackOffice spec 4756 "Web screens"): the tiles, five tabs
 * (open; accepted, waiting for the matrix; applied and measured; dismissed; no category manager), one card per category
 * with its table and each row's effect on supply, a broken step's "repair the ladder first" note above it (the category's
 * own `brokenSteps`, fix4756), the accepted moves' workbook, and — for a
 * holder of decide-all — the switch from "my categories" to all. In the command center's frame, on its own grant
 * (`ClusterAlerts:03`), in English or Arabic (`?lang=`). With the cluster alerts off the routes are absent: the page
 * says so and draws no table. Every sentence about an alert is the server's, in both languages; the page picks one.
 */
export default function ClusterAlertsPage() {
  return (
    <PageFrame
      titleKey="clusterAlerts.title"
      subtitleKey="clusterAlerts.subtitle"
      can={canOpenClusterAlerts}
      notOffered={clusterAlertsNotOffered}
      gateKeys="clusterAlerts.access"
    >
      {({ lang, t }) => <Alerts lang={lang} t={t} />}
    </PageFrame>
  )
}

const box = 'flex min-w-0 flex-col gap-3 rounded-lg border border-border/60 bg-card p-4'
const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
const td = 'px-2 py-1.5 align-top text-start'

function Alerts({ lang, t }: { lang: CcLang; t: CcT }) {
  const [params, setParams] = useSearchParams()
  const tab = tabOf(params)
  const all = allOf(params)
  // The list answers for the switch: absent (404) means the cluster alerts are off on this server.
  const list = useQuery(clusterAlertQueries.list())
  const mine = useQuery(clusterAlertQueries.mine(all))
  const accepted = useQuery(clusterAlertQueries.accepted())
  if (list.isError && isSwitchedOff(list.error))
    return (
      <p className="rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm" data-cc-alerts-off>
        {t('clusterAlerts.off')}
      </p>
    )
  return (
    <QueryState query={list} loading={t('clusterAlerts.loading')} failed={t('clusterAlerts.loadFailed')} lang={lang}>
      {(steps) => (
        <div className="flex flex-col gap-4">
          {mine.data && accepted.data && <Tiles tiles={tilesOf(mine.data, accepted.data, steps)} t={t} />}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('clusterAlerts.tabs')}>
              {CLUSTER_ALERT_TABS.map((key) => (
                <Chip key={key} variant="tab" on={key === tab} onClick={() => setParams(withTab(params, key))} data-cc-alerts-tab={key}>
                  {t(`clusterAlerts.tab.${key}`)}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {mine.data?.canDecideAll && (
                <div className="flex items-center gap-1" role="group" aria-label={t('clusterAlerts.scope.label')}>
                  {([false, true] as const).map((option) => (
                    <Chip
                      key={String(option)}
                      on={option === all}
                      onClick={() => setParams(withAll(params, option), { replace: true })}
                      data-cc-alerts-scope={option ? 'all' : 'mine'}
                    >
                      {t(option ? 'clusterAlerts.scope.all' : 'clusterAlerts.scope.mine')}
                    </Chip>
                  ))}
                </div>
              )}
              <ExportButton
                download={clusterAlertsApi.exportAccepted}
                fallbackName="accepted-cluster-moves.xlsx"
                label={t('clusterAlerts.download')}
                failed={t('clusterAlerts.downloadFailed')}
              />
            </div>
          </div>
          <TabBody tab={tab} mine={mine} lang={lang} t={t} />
        </div>
      )}
    </QueryState>
  )
}

function Tiles({ tiles, t }: { tiles: ReturnType<typeof tilesOf>; t: CcT }) {
  const tile = (key: string, value: ReactNode, hint?: string) => (
    <div key={key} className="flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 bg-card px-3 py-2" data-cc-tile={key}>
      <span className="text-xs text-muted-foreground">{t(`clusterAlerts.tile.${key}`)}</span>
      <span className="text-lg font-semibold">{value}</span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
  return (
    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {tile('open', <Ltr>{count(tiles.open)}</Ltr>)}
      {tile('upWorth', <Ltr>{sar(tiles.upWorthSarPerYear, t)}</Ltr>, t('clusterAlerts.perYear'))}
      {tile(
        'downStock',
        tiles.downStockSar === null ? t('clusterAlerts.notKnown') : <Ltr>{sar(tiles.downStockSar, t)}</Ltr>,
        tiles.downStockUnknown > 0 && tiles.downStockSar !== null ? t('clusterAlerts.notKnownCount', { n: fsi(count(tiles.downStockUnknown)) }) : undefined,
      )}
      {tile('accepted', <Ltr>{count(tiles.accepted)}</Ltr>, tiles.overdue > 0 ? t('clusterAlerts.overdueCount', { n: fsi(count(tiles.overdue)) }) : undefined)}
      {tile('brokenSteps', <Ltr>{count(tiles.brokenSteps)}</Ltr>)}
    </div>
  )
}

function TabBody({ tab, mine, lang, t }: { tab: ClusterAlertTab; mine: UseQueryResult<CcClusterAlertOwnedList>; lang: CcLang; t: CcT }) {
  switch (tab) {
    case 'open':
      return <Owned query={mine} lang={lang} t={t} />
    case 'unowned':
      return <UnownedTab lang={lang} t={t} />
    case 'accepted':
      return <AcceptedTab lang={lang} t={t} />
    case 'applied':
      return <MeasuredTab lang={lang} t={t} />
    case 'dismissed':
      return <DismissedTab lang={lang} t={t} />
  }
}

function UnownedTab({ lang, t }: { lang: CcLang; t: CcT }) {
  const unowned = useQuery(clusterAlertQueries.unowned())
  return <Owned query={unowned} lang={lang} t={t} />
}

/** Mine / Unowned: each category's store alerts, and its broken steps (step alerts) as the note above them. */
function Owned({ query, lang, t }: { query: UseQueryResult<CcClusterAlertOwnedList>; lang: CcLang; t: CcT }) {
  return (
    <QueryState query={query} loading={t('clusterAlerts.loading')} failed={t('clusterAlerts.loadFailed')} lang={lang}>
      {(data) =>
        data.categories.length === 0 ? (
          <Empty t={t} />
        ) : (
          <div className="flex flex-col gap-4">
            {data.categories.map((c) => (
              <Card key={c.category} category={c.category} name={c.categoryName} t={t} before={<BrokenSteps steps={c.brokenSteps} lang={lang} t={t} />}>
                {(c.alerts.length > 0 || c.brokenSteps.length === 0) && <OpenTable rows={c.alerts} lang={lang} t={t} />}
              </Card>
            ))}
          </div>
        )
      }
    </QueryState>
  )
}

function Empty({ t }: { t: CcT }) {
  return <p className="text-sm text-muted-foreground">{t('clusterAlerts.empty')}</p>
}

function Card({ category, name, before, after, children, t }: { category: string; name: string; before?: ReactNode; after?: ReactNode; children: ReactNode; t: CcT }) {
  return (
    <section className={box} data-cc-alert-category={category} aria-label={t('clusterAlerts.categoryLabel', { name: fsi(name) })}>
      <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold tracking-tight">
        <bdi>{name}</bdi>
        <span className="text-xs font-normal text-muted-foreground">
          <Ltr>{category}</Ltr>
        </span>
      </h3>
      {before}
      <div className="overflow-x-auto">{children}</div>
      {after}
    </section>
  )
}

/** "Repair the ladder first": a category's broken steps, above its table (4761). */
function BrokenSteps({ steps, lang, t }: { steps: CcClusterAlertStepRow[]; lang: CcLang; t: CcT }) {
  if (steps.length === 0) return null
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border/60 bg-muted/40 px-3 py-2 text-sm" data-cc-broken-step>
      <span className="font-medium">{t('clusterAlerts.repairFirst')}</span>
      {steps.map((step) => (
        <bdi key={step.alertId} className="block">
          {saysIn(step.reason, lang)}
        </bdi>
      ))}
    </div>
  )
}

function Store({ code, name, lang }: { code: string; name: string; lang: CcLang }) {
  return (
    <span className="flex flex-col">
      <Link to={storeProfileHref(code, { lang })} className="text-primary underline-offset-2 hover:underline">
        <Ltr>{code}</Ltr>
      </Link>
      {name && (
        <span className="text-xs text-muted-foreground">
          <bdi>{name}</bdi>
        </span>
      )}
    </span>
  )
}

/** 1043: the cluster move opens the alert's own page (its reason, its effect on supply, the decision). */
function AlertLink({ alertId, lang, children }: { alertId: string; lang: CcLang; children: string }) {
  return (
    <Link to={clusterAlertHref(alertId, { lang })} className="text-primary underline-offset-2 hover:underline" data-cc-alert-link={alertId}>
      <Ltr>{children}</Ltr>
    </Link>
  )
}

const Direction = ({ direction, t }: { direction: string; t: CcT }) => (
  <span>{direction === 'up' || direction === 'down' ? t(`clusterAlerts.direction.${direction}`) : ''}</span>
)

function Head({ columns, t }: { columns: string[]; t: CcT }) {
  return (
    <thead>
      <tr className="border-b border-border/60">
        {columns.map((c) => (
          <th key={c} className={th}>
            {t(`clusterAlerts.col.${c}`)}
          </th>
        ))}
      </tr>
    </thead>
  )
}

function OpenTable({ rows, lang, t }: { rows: CcClusterAlertRow[]; lang: CcLang; t: CcT }) {
  if (rows.length === 0) return <Empty t={t} />
  return (
    <table className="w-full text-sm">
      <Head columns={['store', 'cluster', 'proposal', 'reason', 'worth', 'effect', 'weeks']} t={t} />
      <tbody>
        {rows.map((r) => (
          <tr key={r.alertId} className="border-b border-border/40" data-cc-alert-row={r.store}>
            <td className={td}><Store code={r.store} name={r.storeName} lang={lang} /></td>
            <td className={td}><AlertLink alertId={r.alertId} lang={lang}>{clusterMove(r.clusterFrom, r.clusterTo)}</AlertLink></td>
            <td className={td}><Direction direction={r.direction} t={t} /></td>
            <td className={td}><bdi>{saysIn(r.reason, lang)}</bdi></td>
            <td className={td}><Ltr>{sar(r.worthSarPerYear, t)}</Ltr></td>
            <td className={td} data-cc-alert-effect><EffectCell effect={r.effect} t={t} /></td>
            <td className={td}><Ltr>{count(r.weeks)}</Ltr></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/**
 * A row's effect on supply, in short: the items joining (up) or leaving (down), and the first order at cost (up) or the
 * store's stock of the leaving items at cost (down). An estimate; a figure not sent is "not known", never 0.
 */
function EffectCell({ effect, t }: { effect: CcClusterAlertEffectSummary | null; t: CcT }) {
  if (!effect) return <span className="text-muted-foreground">{t('clusterAlerts.notKnown')}</span>
  const up = effect.direction === 'up'
  const money = up ? effect.firstOrderSar : effect.storeStockSar
  return (
    <span className="flex flex-col">
      <span>{t(up ? 'clusterAlerts.effect.up' : 'clusterAlerts.effect.down', { items: fsi(count(effect.items)) })}</span>
      <span>
        {money === null ? (
          <span className="text-muted-foreground">{t(up ? 'clusterAlerts.effect.firstOrderNotKnown' : 'clusterAlerts.effect.storeStockNotKnown')}</span>
        ) : (
          t(up ? 'clusterAlerts.effect.firstOrder' : 'clusterAlerts.effect.storeStock', { sar: fsi(sar(money, t)) })
        )}
      </span>
      <span className="text-xs text-muted-foreground">{t('clusterAlerts.effect.estimate')}</span>
    </span>
  )
}

function AcceptedTab({ lang, t }: { lang: CcLang; t: CcT }) {
  const accepted = useQuery(clusterAlertQueries.accepted())
  return (
    <QueryState query={accepted} loading={t('clusterAlerts.loading')} failed={t('clusterAlerts.loadFailed')} lang={lang}>
      {(data) =>
        data.moves.length === 0 ? (
          <Empty t={t} />
        ) : (
          <div className="flex flex-col gap-4">
            {byCategory(data.moves).map((g) => (
              <Card key={g.category} category={g.category} name={g.categoryName} t={t}>
                <AcceptedTable moves={g.rows} overdueDays={data.overdueDays} lang={lang} t={t} />
              </Card>
            ))}
          </div>
        )
      }
    </QueryState>
  )
}

function AcceptedTable({ moves, overdueDays, lang, t }: { moves: CcClusterAlertAcceptedMove[]; overdueDays: number; lang: CcLang; t: CcT }) {
  return (
    <table className="w-full text-sm">
      <Head columns={['store', 'cluster', 'proposal', 'acceptedBy', 'acceptedAt', 'daysWaiting']} t={t} />
      <tbody>
        {moves.map((m) => (
          <tr key={m.alertId} className="border-b border-border/40" data-cc-alert-row={m.store}>
            <td className={td}><Store code={m.store} name={m.storeName} lang={lang} /></td>
            <td className={td}><AlertLink alertId={m.alertId} lang={lang}>{clusterMove(m.clusterFrom, m.clusterTo)}</AlertLink></td>
            <td className={td}><Direction direction={m.direction} t={t} /></td>
            <td className={td}><Ltr>{m.acceptedBy}</Ltr></td>
            <td className={td}><Ltr>{m.acceptedAt}</Ltr></td>
            <td className={td}>
              <span className="flex flex-col gap-1">
                <Ltr>{count(m.daysWaiting)}</Ltr>
                {m.overdue && (
                  <span className="self-start rounded-full bg-danger-050 px-2 py-0.5 text-xs font-medium text-danger-800" data-cc-overdue>
                    {t('clusterAlerts.overdue', { days: fsi(count(overdueDays)) })}
                  </span>
                )}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function MeasuredTab({ lang, t }: { lang: CcLang; t: CcT }) {
  const measured = useQuery(clusterAlertQueries.measured())
  return (
    <QueryState query={measured} loading={t('clusterAlerts.loading')} failed={t('clusterAlerts.loadFailed')} lang={lang}>
      {(data) =>
        data.measures.length === 0 ? (
          <Empty t={t} />
        ) : (
          <div className="flex flex-col gap-4">
            {byCategory(data.measures).map((g) => (
              <Card
                key={g.category}
                category={g.category}
                name={g.categoryName}
                t={t}
                after={<p className="text-xs text-muted-foreground"><bdi>{saysIn(g.rows[0].note, lang)}</bdi></p>}
              >
                <MeasuredTable measures={g.rows} lang={lang} t={t} />
              </Card>
            ))}
          </div>
        )
      }
    </QueryState>
  )
}

/** A figure in percent, signed; a figure not known is the words, never 0. */
function Pct({ value, t }: { value: number | null; t: CcT }) {
  const text = signedPercent(value)
  return text === null ? <span className="text-muted-foreground">{t('clusterAlerts.notKnown')}</span> : <Ltr>{t('format.percent', { value: text })}</Ltr>
}

function MeasuredTable({ measures, lang, t }: { measures: CcClusterAlertMeasure[]; lang: CcLang; t: CcT }) {
  return (
    <table className="w-full text-sm">
      <Head columns={['store', 'cluster', 'proposal', 'applied', 'result', 'change', 'peers']} t={t} />
      <tbody>
        {measures.map((m) => (
          <tr key={m.alertId} className="border-b border-border/40" data-cc-alert-row={m.store}>
            <td className={td}><Store code={m.store} name={m.storeName} lang={lang} /></td>
            <td className={td}><AlertLink alertId={m.alertId} lang={lang}>{clusterMove(m.clusterFrom, m.clusterTo)}</AlertLink></td>
            <td className={td}><Direction direction={m.direction} t={t} /></td>
            <td className={td}><Ltr>{m.appliedNight}</Ltr></td>
            <td className={td} data-cc-measure-status={m.status}>
              {m.status === 'not-measurable' ? (
                <bdi>{saysIn(m.notMeasurable, lang) || t('clusterAlerts.measure.notMeasurable')}</bdi>
              ) : m.status === 'waiting' ? (
                t('clusterAlerts.measure.waiting', { day: fsi(m.dueNight) })
              ) : (
                t('clusterAlerts.measure.measured', { day: fsi(m.measuredNight) })
              )}
            </td>
            <td className={td}><Pct value={m.changePct} t={t} /></td>
            <td className={td}>
              <span className="flex flex-col">
                <Pct value={m.peerMedianChangePct} t={t} />
                {m.peersMeasured !== null && (
                  <span className="text-xs text-muted-foreground">{t('clusterAlerts.peerCount', { n: fsi(count(m.peersMeasured)) })}</span>
                )}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** A server stamp (`yyyy-MM-ddTHH:mm:ss`, local) to the minute. */
const stamp = (at: string): string => at.replace('T', ' ').slice(0, 16)

/** The dismissed alerts (fix4756 `GET .../Dismissed`), by category, newest dismissal first as the server orders them. */
function DismissedTab({ lang, t }: { lang: CcLang; t: CcT }) {
  const dismissed = useQuery(clusterAlertQueries.dismissed())
  return (
    <QueryState query={dismissed} loading={t('clusterAlerts.loading')} failed={t('clusterAlerts.loadFailed')} lang={lang}>
      {(data) =>
        data.alerts.length === 0 ? (
          <Empty t={t} />
        ) : (
          <div className="flex flex-col gap-4">
            {byCategory(data.alerts).map((g) => (
              <Card key={g.category} category={g.category} name={g.categoryName} t={t}>
                <DismissedTable rows={g.rows} lang={lang} t={t} />
              </Card>
            ))}
          </div>
        )
      }
    </QueryState>
  )
}

function DismissedTable({ rows, lang, t }: { rows: CcClusterAlertDismissedRow[]; lang: CcLang; t: CcT }) {
  return (
    <table className="w-full text-sm">
      <Head columns={['store', 'cluster', 'dismissReason', 'quietUntil', 'dismissedBy', 'dismissedAt']} t={t} />
      <tbody>
        {rows.map((r) => (
          <tr key={r.alertId} className="border-b border-border/40" data-cc-alert-row={r.alert?.store ?? r.alertId}>
            <td className={td}>
              {r.alert ? (
                <Store code={r.alert.store} name={r.alert.storeName} lang={lang} />
              ) : (
                <span data-cc-dismissed-step>{t('clusterAlerts.brokenStep')}</span>
              )}
            </td>
            <td className={td}>
              <AlertLink alertId={r.alertId} lang={lang}>
                {r.alert ? clusterMove(r.alert.clusterFrom, r.alert.clusterTo) : r.step ? clusterMove(r.step.stepFrom, r.step.stepTo) : r.alertId}
              </AlertLink>
            </td>
            <td className={td}>
              <span className="flex flex-col">
                <bdi>{saysIn(r.reasonText, lang) || r.reason}</bdi>
                {r.note && (
                  <span className="text-xs text-muted-foreground">
                    <bdi>{r.note}</bdi>
                  </span>
                )}
              </span>
            </td>
            <td className={td}>{r.quietUntil ? <Ltr>{r.quietUntil}</Ltr> : ''}</td>
            <td className={td}>{r.dismissedByName ? <bdi>{r.dismissedByName}</bdi> : <Ltr>{r.dismissedBy}</Ltr>}</td>
            <td className={td}><Ltr>{stamp(r.dismissedAt)}</Ltr></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

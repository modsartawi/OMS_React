import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import { canViewDeadStock, deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { deadStockHref, deadStockReturnsHref, transferProposalsHref } from '@/core/demand-planning-routes'
import { canViewTransfers } from '@/core/demand-planning-transfers'
import {
  DEAD_ROUTES,
  RETURN_STATES,
  known,
  type DeadLine,
  type DeadStoreRow,
  type DeadSummary,
} from '@/core/models/demand-planning-dead-stock'
import { usePermissions } from '@/core/permissions'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { deadStockApi, deadStockKeys } from './api'
import SaleWords from './SaleWords'
import {
  LIST_PAGE,
  dayOf,
  lineRoutes,
  listTarget,
  money,
  nightProblem,
  pickStore,
  qty,
  regionsOf,
  storesOf,
  switchNotes,
  withinStore,
  type LineRoute,
  type ListTarget,
} from './dead-stock'
import { LINK } from './link'
import { usePatchParams } from './params'
import { returnStatus, toneSeverity } from './returns'

const NS = 'demand-planning-dead-stock'
/** The transfer trips' own words for a trip's state (`proposals.state.*`). */
const RUNS = 'demand-planning-runs'

/**
 * Demand planning — dead stock, a store's list (oms 1051, BackOffice spec 4802): the stock that no longer sells in a
 * store, the largest value first, each line with the days since its last sale, the other stores that sell it, and its
 * route in words: transfer to a store (with its trip), return to the warehouse (with its return), the mark-down list, or
 * left with the reason. One line may take two routes: each part is printed with its quantity.
 *
 * Routes: BackOffice 4803 (`Stores`, `Stores/{store}`), 4805 (`Stores/{store}/Return`). Behind
 * `DemandPlanningDeadStock:01`. Every route is absent (a bare 404) while its switch is off: the list's says "switched
 * off"; the store's return is then simply not drawn. The sort and the pages are the server's (about 2,900 lines a store).
 */
export default function DeadStockPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewDeadStock} ns={NS} title={t('list.title')} subtitle={t('list.subtitle')}>
      <DeadStock />
    </ScreenGate>
  )
}

function DeadStock() {
  const { t } = useTranslation(NS)
  const [params, set] = usePatchParams()
  const target = listTarget(params)

  // The night, the switches and the stores this reader may see: the picker, and the page's first read.
  const summary = useQuery({ queryKey: deadStockKeys.summary(), queryFn: () => deadStockApi.stores(), retry: false })

  if (deadStockAbsent(summary.error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-dead-off="">
        {t('list.off')}
      </p>
    )
  if (summary.isError)
    return <ErrorBanner className="p-2.5" title={t('list.failedTitle')} message={apiErrorMessage(summary.error, t('list.failed'))} />
  if (!summary.data) return <p className="text-sm text-muted-foreground">{t('list.loading')}</p>

  const top = summary.data
  const store = pickStore(top.stores, target.store)
  const regions = regionsOf(top.stores)
  const stores = storesOf(top.stores, target.region)

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-dead="">
      <Top top={top} />
      {top.stores.length > 1 && (
        <div className="flex flex-wrap items-end gap-3">
          {regions.length > 1 && (
            <Field label={t('list.region')}>
              <Select
                value={target.region}
                onChange={(e) => set({ region: e.target.value, store: '', route: '', page: '' })}
                className="w-44 max-w-full"
                data-dp-dead-region=""
              >
                <option value="">{t('list.allRegions')}</option>
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {fsi(r)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label={t('list.store')}>
            <Select
              value={store}
              onChange={(e) => set({ store: e.target.value, route: '', page: '' })}
              className="w-72 max-w-full"
              data-dp-dead-store=""
            >
              <option value="">{t('list.pickStore')}</option>
              {/* A store opened by a link that the region filter leaves out is still the one shown. */}
              {(store && !stores.some((s) => s.store === store)
                ? [...top.stores.filter((s) => s.store === store), ...stores]
                : stores
              ).map((s) => (
                <option key={s.store} value={s.store}>
                  {fsi(formatPair(s.store, s.storeName))}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}
      {store ? <StoreList store={store} target={target} set={set} /> : top.day ? <StoresTable stores={stores} /> : null}
    </div>
  )
}

/** What the list says first: the day it is of, a night that failed, the routes switched off (each once), the reader's reach. */
function Top({ top }: { top: DeadSummary }) {
  const { t } = useTranslation(NS)
  const problem = nightProblem(top)
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground" data-dp-dead-top="">
      {top.day && (
        <p data-dp-dead-day="">
          <Trans t={t} i18nKey="list.night" values={{ day: dayOf(top.day) }} components={{ d: <Ltr /> }} />
        </p>
      )}
      {problem && (
        <p className="text-foreground" data-dp-dead-night={problem}>
          {t(`list.nightProblem.${problem}`)}
          {problem === 'failed' && top.nightError && (
            <>
              {' '}
              <bdi>{top.nightError}</bdi>
            </>
          )}
        </p>
      )}
      {problem === 'failed' && !top.day && <p>{t('list.nightProblem.none')}</p>}
      {switchNotes(top).map((note) => (
        <p key={note} className="text-foreground" data-dp-dead-note={note}>
          {t(`list.note.${note}`)}
        </p>
      ))}
      {top.restricted && <p data-dp-dead-restricted="">{t('list.restricted')}</p>}
    </div>
  )
}

/** The stores to pick from, the largest value first (the server's order), each a link to its list. */
function StoresTable({ stores }: { stores: DeadStoreRow[] }) {
  const { t } = useTranslation(NS)
  if (stores.length === 0)
    return (
      <p className="text-sm text-muted-foreground" data-dp-dead-stores-empty="">
        {t('list.stores.empty')}
      </p>
    )
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-4" data-dp-dead-stores="">
      <h3 className="text-sm font-semibold">{t('list.stores.title')}</h3>
      <table className="w-full table-fixed text-xs">
        <colgroup>
          <col />
          <col className="w-16" />
          <col className="w-20" />
          <col className="w-28" />
          <col className="w-24" />
        </colgroup>
        <thead className="text-muted-foreground">
          <tr className="border-b border-border">
            <th className="py-1.5 pe-3 text-start font-medium">{t('list.stores.col.store')}</th>
            <th className="py-1.5 pe-3 text-end font-medium">{t('list.stores.col.lines')}</th>
            <th className="py-1.5 pe-3 text-end font-medium">{t('list.stores.col.units')}</th>
            <th className="py-1.5 pe-3 text-end font-medium">{t('list.stores.col.value')}</th>
            <th className="py-1.5 text-end font-medium">{t('list.stores.col.open')}</th>
          </tr>
        </thead>
        <tbody>
          {stores.map((s) => (
            <tr key={s.store} className="border-b border-border/50 align-top" data-dp-dead-store-row={s.store}>
              <td className="break-words py-1.5 pe-3">
                <Link to={deadStockHref({ store: s.store })} className={LINK} title={t('list.stores.open', { store: fsi(s.store) })}>
                  <Ltr>{s.store}</Ltr>
                </Link>{' '}
                <bdi>{s.storeName}</bdi>
                {s.region && (
                  <span className="text-muted-foreground">
                    {' · '}
                    <bdi>{s.region}</bdi>
                  </span>
                )}
                {/* The store's return that is not final, as it stands now: a sub-line, never a sixth column. */}
                {s.openReturnId && (
                  <div className="text-muted-foreground" data-dp-dead-store-open-return={s.openReturnId}>
                    {t('list.stores.openReturn')} {t(`state.${known(RETURN_STATES, s.openReturnState)}`)}
                    {' · '}
                    <Link to={deadStockReturnsHref({ return: s.openReturnId })} className={LINK}>
                      {t('list.openReturn')}
                    </Link>
                  </div>
                )}
              </td>
              <td className="py-1.5 pe-3 text-end">
                <Ltr>{qty(s.lines)}</Ltr>
              </td>
              <td className="py-1.5 pe-3 text-end">
                <Ltr>{qty(s.units)}</Ltr>
              </td>
              <td className="py-1.5 pe-3 text-end">
                <Ltr>{money(s.value)}</Ltr>
              </td>
              <td className="py-1.5 text-end">
                <Ltr>{money(s.openValue)}</Ltr>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function StoreList({ store, target, set }: { store: string; target: ListTarget; set: (patch: Record<string, string>) => void }) {
  const { t } = useTranslation(NS)
  const list = useQuery({
    queryKey: deadStockKeys.store(store, target.route, target.page),
    queryFn: () => deadStockApi.store(store, { route: target.route, page: target.page, pageSize: LIST_PAGE }),
    retry: false,
    // The next page of the SAME store keeps the lines shown; another store never borrows the previous store's.
    placeholderData: (shown) => withinStore(shown, store),
  })
  // The store's one return proposed or on its way. Its route is absent (404) while returns are off, and it may fail on
  // its own: the list never waits for it and draws nothing in its place.
  const storeReturn = useQuery({ queryKey: deadStockKeys.storeReturn(store), queryFn: () => deadStockApi.storeReturn(store), retry: false })

  if (list.isError)
    return <ErrorBanner className="p-2.5" title={t('list.failedTitle')} message={apiErrorMessage(list.error, t('list.failed'))} />
  if (!list.data) return <p className="text-sm text-muted-foreground">{t('list.loading')}</p>

  const data = list.data
  const ret = storeReturn.data?.return ?? null
  const routeTotal = (route: string) => data.byRoute.find((r) => r.route === route)
  const tabs = ['all', ...DEAD_ROUTES] as const
  const tab = target.route || 'all'

  return (
    <section className="flex min-w-0 flex-col gap-3" data-dp-dead-list={data.store}>
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">
          <Trans t={t} i18nKey="list.storeTitle" values={{ store: data.store }} components={{ s: <Ltr /> }} /> <bdi>{data.storeName}</bdi>
          {data.region && (
            <span className="font-normal text-muted-foreground">
              {' · '}
              <bdi>{data.region}</bdi>
            </span>
          )}
        </h3>
        <p className="text-xs" data-dp-dead-total="">
          <Trans
            t={t}
            i18nKey="list.total"
            values={{ lines: qty(data.total.lines), units: qty(data.total.units), value: money(data.total.value) }}
            components={{ l: <Ltr />, u: <Ltr />, v: <Ltr /> }}
          />
        </p>
        {ret && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" data-dp-dead-store-return={ret.returnId}>
            <span>
              <Trans
                t={t}
                i18nKey="list.storeReturn"
                values={{ rows: qty(ret.rows), value: money(ret.value) }}
                components={{ n: <Ltr />, v: <Ltr /> }}
              />
            </span>
            <StatusBadge sev={toneSeverity(returnStatus(ret).tone)}>{t(`state.${returnStatus(ret).state}`)}</StatusBadge>
            <Link to={deadStockReturnsHref({ return: ret.returnId })} className={LINK}>
              {t('list.openReturn')}
            </Link>
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('list.tabsAria')}>
        {tabs.map((key) => (
          <Chip
            key={key}
            variant="tab"
            on={tab === key}
            onClick={() => set({ route: key === 'all' ? '' : key, page: '' })}
            data-dp-dead-tab={key}
          >
            {t(`list.tab.${key}`, { lines: fsi(qty(key === 'all' ? data.total.lines : (routeTotal(key)?.lines ?? 0))) })}
          </Chip>
        ))}
      </div>
      {tab !== 'all' && (
        <p className="text-xs text-muted-foreground" data-dp-dead-tab-value="">
          <Trans t={t} i18nKey="list.tabValue" values={{ value: money(routeTotal(tab)?.value ?? 0) }} components={{ v: <Ltr /> }} />
        </p>
      )}

      {data.lines.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-dp-dead-empty="">
          {t('list.empty')}
        </p>
      ) : (
        // Four columns of fixed share, long words broken: the table never scrolls sideways, at a store's screen width too.
        <table className="w-full table-fixed text-xs" data-dp-dead-lines="">
          <colgroup>
            <col className="w-[32%]" />
            <col className="w-14" />
            <col className="w-24" />
            <col />
          </colgroup>
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-1.5 pe-3 text-start font-medium">{t('list.col.item')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">{t('list.col.units')}</th>
              <th className="py-1.5 pe-3 text-end font-medium">{t('list.col.value')}</th>
              <th className="py-1.5 text-start font-medium">{t('list.col.route')}</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line) => (
              <LineRow key={line.item} line={line} minLineValue={data.minLineValue} />
            ))}
          </tbody>
        </table>
      )}
      {data.totalLines > data.pageSize && (
        <GridPager
          page={data.page}
          pageSize={data.pageSize}
          totalMatches={data.totalLines}
          busy={list.isFetching}
          onPage={(page) => set({ page: page > 1 ? String(page) : '' })}
        />
      )}
    </section>
  )
}

function LineRow({ line, minLineValue }: { line: DeadLine; minLineValue: number }) {
  const { t } = useTranslation(NS)
  return (
    <tr className="border-b border-border/50 align-top" data-dp-dead-line={line.item}>
      <td className="break-words py-1.5 pe-3">
        <div>
          <Ltr>{line.item}</Ltr> <bdi>{line.itemName}</bdi>
        </div>
        <div className="text-muted-foreground">
          <SaleWords of={line} base="list.sale" />
          {' · '}
          <Trans t={t} i18nKey="list.others" values={{ stores: String(line.otherStoresSelling30d) }} components={{ n: <Ltr /> }} />
          {' · '}
          <Trans t={t} i18nKey="list.nights" values={{ nights: String(line.nightsDead) }} components={{ n: <Ltr /> }} />
        </div>
      </td>
      <td className="py-1.5 pe-3 text-end">
        <Ltr>{qty(line.units)}</Ltr>
      </td>
      <td className="py-1.5 pe-3 text-end">
        <Ltr>{money(line.value)}</Ltr>
      </td>
      <td className="break-words py-1.5">
        <ul className="flex flex-col gap-1.5">
          {lineRoutes(line).map((route, i) => (
            <RouteWords key={i} route={route} minLineValue={minLineValue} />
          ))}
        </ul>
      </td>
    </tr>
  )
}

/**
 * One route of a line in words: what took how many units, why, and a link to the trip or the return. A trip and a return
 * are named by their state as it stands NOW (`route.now`), each in its own page's words: the night's reason ("proposed,
 * waiting for approval") goes stale the moment a person decides. One that no longer exists says so and is not a link.
 */
function RouteWords({ route, minLineValue }: { route: LineRoute; minLineValue: number }) {
  const { t } = useTranslation(NS)
  const mayOpenTrip = canViewTransfers(usePermissions())
  const gone = route.now === 'gone'
  const trip = route.kind === 'transfer' && route.now ? (gone ? t('list.gone.transfer') : t(`${RUNS}:proposals.state.${route.now}`)) : ''
  const ret = route.kind === 'return' && route.now ? (gone ? t('list.gone.return') : t(`state.${route.now}`)) : ''
  return (
    <li data-dp-dead-route={route.kind} data-dp-dead-reason={route.reason} data-dp-dead-now={route.now}>
      <span className="font-medium">
        <Trans
          t={t}
          i18nKey={`list.route.${route.kind}`}
          values={{ store: route.refStore ?? '', qty: qty(route.qty) }}
          components={{ s: <Ltr />, q: <Ltr /> }}
        />
      </span>{' '}
      <span className="text-muted-foreground">
        {route.kind === 'leave' ? (
          <Trans t={t} i18nKey={`list.left.${route.reason}`} values={{ min: money(minLineValue) }} components={{ v: <Ltr /> }} />
        ) : (
          // A trip's reason IS its state as the night read it: the state now takes its place.
          trip || t(`list.part.${route.reason}`)
        )}
        {ret && (
          <>
            {' '}
            {ret}
          </>
        )}
      </span>
      {route.kind === 'transfer' && route.refId && !gone && (
        <>
          {' · '}
          {mayOpenTrip ? (
            <Link to={transferProposalsHref({ trip: route.refId })} className={LINK} data-dp-dead-trip="">
              <Trans t={t} i18nKey="list.trip" values={{ trip: route.refId }} components={{ t: <Ltr /> }} />
            </Link>
          ) : (
            <Trans t={t} i18nKey="list.trip" values={{ trip: route.refId }} components={{ t: <Ltr /> }} />
          )}
        </>
      )}
      {route.kind === 'return' && route.refId && !gone && (
        <>
          {' · '}
          <Link to={deadStockReturnsHref({ return: route.refId })} className={LINK} data-dp-dead-return="">
            {t('list.openReturn')}
          </Link>
        </>
      )}
    </li>
  )
}

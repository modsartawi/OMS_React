import { Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { storeProfileHref } from '@/core/command-center-routes'
import type { CcLang, CcSupplyLevel, CcSupplyRoom, CcSupplyStoresBy } from '@/core/models/command-center'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { count } from './format'
import type { CcT } from './lang'
import PageFrame from './PageFrame'
import QueryState from './QueryState'
import { CcBand } from './reach'
import { forecastSection } from './supply-forecast'
import { supplyRoomQuery, supplySeriesQuery, supplyStoresQuery } from './supply-api'
import SupplyLine from './SupplyLine'
import { FigureValue, ForecastSection, InboundSection, OwedSection, ShortagesSection, SupplyCards } from './SupplySections'
import {
  asNumber,
  cardsToDraw,
  isRestricted,
  isSwitchedOff,
  lineFromValue,
  lineOf,
  lineOptions,
  lineRows,
  lineValue,
  openOf,
  nameOf,
  reasonRows,
  sectionsOf,
  shareText,
  subjectName,
  type SupplyFigureText,
  withLine,
  withOpen,
} from './supply-view'

/**
 * The command center's supply room (oms 1044, BackOffice spec 4765; routes 4766, 4767): last night's service level from
 * the warehouses to the pharmacies. One tile per supplying warehouse against its 28-day figure, the bar of reasons for
 * lines not sent, a 13-week line (chain, warehouse, region or category) where a night that did not run is a gap, and the
 * tables by region and by category, each row opening its pharmacies and each pharmacy its profile. Pending lines are
 * shown apart (out of both shares). The data-as-of day stands under the title.
 *
 * - **Switched off** (`CommandCenter:SupplyRoom`): the route is absent and the page says so (decision O8).
 * - **No colour for good or poor**: no limits are set, so every figure is drawn in ink.
 * - **A restricted reader**: the band "your N stores", no warehouse tile (a warehouse serves stores not theirs), and the
 *   chain, regions and categories over their own stores, as the server counted them.
 *
 * oms 1045 adds, below it, the cards the route returned (transfers, pushes, urgent), what is owed, the shortages coming
 * and inbound (`./SupplySections`); a restricted reader gets what is owed only.
 *
 * In the command center's frame (`./PageFrame`): behind the analytics view grant, in English or Arabic (`?lang=`).
 */
export default function SupplyPage() {
  return (
    <PageFrame titleKey="supply.title" subtitleKey="supply.subtitle" lead={({ t }) => <SupplyStatus t={t} />}>
      {({ lang, t }) => <Room lang={lang} t={t} />}
    </PageFrame>
  )
}

/** The data-as-of day under the title, once the room has answered (the body's own query: one request). */
function SupplyStatus({ t }: { t: CcT }) {
  const room = useQuery(supplyRoomQuery())
  if (!room.data?.dataAsOf) return null
  return (
    <p className="text-xs font-medium text-foreground" data-cc-supply-as-of>
      {t('supply.dataAsOf', { date: fsi(room.data.dataAsOf) })}
    </p>
  )
}

function Room({ lang, t }: { lang: CcLang; t: CcT }) {
  const room = useQuery(supplyRoomQuery())
  if (room.isError && isSwitchedOff(room.error))
    return (
      <p className="text-sm text-muted-foreground" role="status" data-cc-supply-off>
        {t('supply.switchedOff')}
      </p>
    )
  return (
    <QueryState query={room} loading={t('supply.loading')} failed={t('supply.loadFailed')} lang={lang}>
      {(data) => <RoomBody room={data} lang={lang} t={t} />}
    </QueryState>
  )
}

function RoomBody({ room, lang, t }: { room: CcSupplyRoom; lang: CcLang; t: CcT }) {
  const restricted = isRestricted(room)
  const sections = sectionsOf(room)
  const forecast = forecastSection(room)
  return (
    <div className="flex flex-col gap-6" data-cc-supply>
      <CcBand band={room.band} lang={lang} />
      {!room.available && (
        <p className="text-sm text-muted-foreground" data-cc-supply-not-available>
          {t('supply.notAvailable')}
        </p>
      )}
      {room.chain && (
        <section className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tile title={restricted ? t('supply.tile.yourStores') : t('supply.tile.chain')} level={room.chain} kind="chain" t={t} />
            {/* Spec 4765: a restricted reader has no warehouse tile; the server sends none to them either. */}
            {!restricted &&
              room.warehouses.map((w) => <Tile key={w.key} title={w.key} machine level={w} kind="warehouse" t={t} />)}
          </div>
          <p className="text-xs text-muted-foreground">{t('supply.pendingNote')}</p>
        </section>
      )}
      {room.chain && <Reasons level={room.chain} t={t} />}
      <SeriesSection room={room} lang={lang} t={t} />
      <div className="grid gap-6 xl:grid-cols-2">
        <GroupTable by="region" levels={room.regions} lang={lang} t={t} />
        <GroupTable by="category" levels={room.categories} lang={lang} t={t} />
      </div>
      {/* oms 1045: below the service level, the cards the route returned, what is owed, the shortages coming and inbound.
          A restricted reader gets what is owed only (spec 4765): a warehouse has no store. */}
      <SupplyCards cards={cardsToDraw(room)} t={t} />
      {sections.owed && room.owed && <OwedSection owed={room.owed} t={t} />}
      {sections.shortages && room.shortages && <ShortagesSection shortages={room.shortages} t={t} />}
      {sections.inbound && room.inbound && <InboundSection inbound={room.inbound} t={t} />}
      {/* oms 1050 (spec 4791, 4799): forecast accuracy — absent when the route does not carry it (switched off, restricted). */}
      {!restricted && forecast.state !== 'absent' && <ForecastSection view={forecast} t={t} />}
    </div>
  )
}

/** One figure of a tile: its words, its value isolated by kind. */
function Figure({ label, value, attr }: { label: string; value: SupplyFigureText; attr: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2" data-cc-supply-figure={attr}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums text-foreground">
        <FigureValue value={value} />
      </dd>
    </div>
  )
}

/**
 * A warehouse's (or the chain's) tile: lines sent in full and units sent with their 28-day figures beside them, the
 * lines asked and not sent, and the pending lines apart. Ink only: no colour says good or poor.
 */
function Tile({ title, machine = false, level, kind, t }: { title: string; machine?: boolean; level: CcSupplyLevel; kind: string; t: CcT }) {
  const d28 = level.last28Days
  return (
    <article className="rounded-lg border border-border bg-card p-3 text-sm" data-cc-supply-tile={kind === 'chain' ? 'chain' : level.key}>
      <h3 className="mb-2 font-semibold text-foreground">{machine ? <Ltr>{title}</Ltr> : title}</h3>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
        <span className="text-2xl font-semibold tabular-nums text-foreground" data-cc-supply-share>
          <FigureValue value={shareText(level.linesShare, t)} />
        </span>
        <span className="text-xs text-muted-foreground">{t('supply.tile.linesShare')}</span>
      </div>
      <dl className="flex flex-col gap-1">
        <Figure attr="units" label={t('supply.tile.unitsShare')} value={shareText(level.unitsShare, t)} />
        <Figure attr="lines28" label={t('supply.tile.lines28')} value={shareText(d28?.linesShare, t)} />
        <Figure attr="units28" label={t('supply.tile.units28')} value={shareText(d28?.unitsShare, t)} />
        <Figure attr="asked" label={t('supply.tile.asked')} value={asNumber(count(level.asked))} />
        <Figure attr="notSent" label={t('supply.tile.notSent')} value={asNumber(count(level.notSent))} />
        <Figure attr="pending" label={t('supply.tile.pending')} value={asNumber(count(level.pending))} />
      </dl>
    </article>
  )
}

/**
 * The bar of reasons: why the lines not sent (or sent reduced) were held back, in the server's order, each a bar in one
 * ink (a reason is not good or poor) with its count. The width is the count over the largest: geometry, not a figure.
 */
function Reasons({ level, t }: { level: CcSupplyLevel; t: CcT }) {
  const rows = reasonRows(level)
  const most = Math.max(0, ...rows.map((r) => r.count))
  return (
    <section className="flex flex-col gap-2" data-cc-supply-reasons>
      <h2 className="text-base font-semibold text-foreground">{t('supply.reasons.title')}</h2>
      {most === 0 ? (
        <p className="text-sm text-muted-foreground">{t('supply.reasons.none')}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm" aria-label={t('supply.reasons.title')}>
          {rows.map((r) => (
            <li key={r.reason} className="grid grid-cols-[minmax(10rem,16rem)_1fr_4rem] items-center gap-2" data-cc-supply-reason={r.reason}>
              <span className="text-muted-foreground">{t(`supply.reason.${r.reason}`)}</span>
              <span className="h-2.5 w-full rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-foreground/60" style={{ width: `${(r.count / most) * 100}%` }} />
              </span>
              <span className="text-end tabular-nums">
                <Ltr>{count(r.count)}</Ltr>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** The 13-week line and its switch: the chain, a warehouse (head office only), a region or a category. */
function SeriesSection({ room, lang, t }: { room: CcSupplyRoom; lang: CcLang; t: CcT }) {
  const [params, setParams] = useSearchParams()
  const choice = lineOf(params, isRestricted(room))
  const series = useQuery(supplySeriesQuery(choice.by, choice.key))
  const rows = lineRows(series.data)
  const gaps = rows.filter((r) => r.state !== 'ran').length
  return (
    <section className="flex flex-col gap-2" data-cc-supply-line={lineValue(choice)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">{t('supply.line.title', { subject: fsi(subjectName(choice, t)) })}</h2>
        <Field label={t('supply.line.label')} className="w-64">
          <Select value={lineValue(choice)} onChange={(e) => setParams(withLine(params, lineFromValue(e.target.value)), { replace: true })}>
            <option value="chain">{t('supply.line.chain')}</option>
            {lineOptions(room).map((group) => (
              <optgroup key={group.by} label={t(`supply.line.group.${group.by}`)}>
                {group.keys.map((key) => (
                  <option key={key} value={lineValue({ by: group.by, key })}>
                    {fsi(subjectName({ by: group.by, key }, t))}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
      </div>
      <QueryState query={series} loading={t('supply.line.loading')} failed={t('supply.line.loadFailed')} lang={lang}>
        {() =>
          rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('supply.line.empty')}</p>
          ) : (
            <>
              <SupplyLine rows={rows} lang={lang} t={t} />
              {gaps > 0 && (
                <p className="text-xs text-muted-foreground" data-cc-supply-gaps={gaps}>
                  {t('supply.line.gaps', { count: fsi(gaps) })}
                </p>
              )}
            </>
          )
        }
      </QueryState>
    </section>
  )
}

/** The columns every service-level table shares, after its name column. */
function LevelCells({ level, t }: { level: CcSupplyLevel; t: CcT }) {
  const cells = [
    shareText(level.linesShare, t),
    shareText(level.unitsShare, t),
    asNumber(count(level.asked)),
    asNumber(count(level.notSent)),
    asNumber(count(level.pending)),
  ]
  return (
    <>
      {cells.map((value, i) => (
        <td key={i} className="py-1 text-end tabular-nums">
          <FigureValue value={value} />
        </td>
      ))}
    </>
  )
}

function LevelHeads({ first, t }: { first: string; t: CcT }) {
  const heads = ['linesShare', 'unitsShare', 'asked', 'notSent', 'pending']
  return (
    <tr className="border-b border-border/60 text-xs text-muted-foreground">
      <th scope="col" className="py-1.5 text-start font-medium">
        {first}
      </th>
      {heads.map((h) => (
        <th key={h} scope="col" className="py-1.5 text-end font-medium">
          {t(`supply.table.${h}`)}
        </th>
      ))}
    </tr>
  )
}

/**
 * The table by region or by category, as the server counted them. A row opens the pharmacies behind it (`?open=`), and
 * each pharmacy opens its store profile. A plain table, not AG Grid: the page lays itself out right to left live.
 */
function GroupTable({ by, levels, lang, t }: { by: CcSupplyStoresBy; levels: readonly CcSupplyLevel[]; lang: CcLang; t: CcT }) {
  const [params, setParams] = useSearchParams()
  const open = openOf(params)
  const name = (key: string) => nameOf(by, key, t)
  return (
    <section className="flex flex-col gap-2" data-cc-supply-table={by}>
      <h2 className="text-base font-semibold text-foreground">{t(`supply.table.title.${by}`)}</h2>
      {levels.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('supply.table.empty')}</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{t(`supply.table.caption.${by}`)}</caption>
          <thead>
            <LevelHeads first={t(`supply.table.${by}`)} t={t} />
          </thead>
          <tbody>
            {levels.map((level) => {
              const isOpen = open?.by === by && open.key === level.key
              return (
                <Fragment key={level.key}>
                  <tr className="border-b border-border/40" data-cc-supply-row={level.key}>
                    <th scope="row" className="py-1 text-start font-normal">
                      <Button
                        variant="ghost"
                        aria-expanded={isOpen}
                        aria-label={t(isOpen ? 'supply.table.close' : 'supply.table.open', { name: fsi(name(level.key)) })}
                        onClick={() => setParams(withOpen(params, { by, key: level.key }), { replace: true })}
                        data-cc-supply-open={level.key}
                      >
                        <bdi>{name(level.key)}</bdi>
                      </Button>
                    </th>
                    <LevelCells level={level} t={t} />
                  </tr>
                  {isOpen && (
                    <tr data-cc-supply-stores-of={level.key}>
                      <td colSpan={6} className="bg-muted/30 px-3 py-2">
                        <Stores by={by} groupKey={level.key} lang={lang} t={t} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}

/** The pharmacies behind an open region or category, each opening its store profile in the page language. */
function Stores({ by, groupKey, lang, t }: { by: CcSupplyStoresBy; groupKey: string; lang: CcLang; t: CcT }) {
  const stores = useQuery(supplyStoresQuery(by, groupKey))
  return (
    <QueryState query={stores} loading={t('supply.stores.loading')} failed={t('supply.stores.loadFailed')} lang={lang}>
      {(data) =>
        data.stores.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('supply.stores.empty')}</p>
        ) : (
          <table className="w-full text-sm" data-cc-supply-stores>
            <caption className="sr-only">{t('supply.stores.caption')}</caption>
            <thead>
              <LevelHeads first={t('supply.stores.store')} t={t} />
            </thead>
            <tbody>
              {data.stores.map((store) => (
                <tr key={store.key} className="border-b border-border/40 last:border-0" data-cc-supply-store={store.key}>
                  <th scope="row" className="py-1 text-start font-normal">
                    <Link to={storeProfileHref(store.key, { lang })} className="text-primary underline-offset-2 hover:underline">
                      <Ltr>{store.key}</Ltr>
                    </Link>
                  </th>
                  <LevelCells level={store} t={t} />
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
    </QueryState>
  )
}

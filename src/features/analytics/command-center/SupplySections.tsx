import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { CC_SUPPLY_NO_CATEGORY, type CcSupplyInbound, type CcSupplyOwed, type CcSupplyOwedFigure, type CcSupplyShortages } from '@/core/models/command-center'
import { usePermissions } from '@/core/permissions'
import Ltr from '@/core/ui/Ltr'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanningPages } from './access'
import { count, fixed, percent, sar, sarChange } from './format'
import type { CcT } from './lang'
import type { ForecastCell, ForecastSection as ForecastSectionView } from './supply-forecast'
import { cardFigureKind, dpHref, expectedShareText, nameOf, type SupplyCardView, type SupplyFigureText } from './supply-view'

/**
 * The supply room's sections below service level (oms 1045, BackOffice spec 4765; routes 4768, 4769, 4770): what is owed,
 * the shortages coming to each warehouse, inbound with the suppliers whose lead time slipped, and the three cards.
 *
 * - **Not available** (a section's `available: false`): the section says so in a sentence that names nothing technical
 *   (never the switch key), and draws no empty table.
 * - **Links**: a figure links to its demand-planning page only for a reader with `DemandPlanning:03`; plain text otherwise.
 * - **Value** is at retail price, as the planner pages value it (decision O4), and is labelled so.
 * - Ink only: no colour says good or poor.
 */

// ── Shared pieces ──────────────────────────────────────────────────────────────────────────────────────────────────

/** A demand-planning page's link for a reader who holds its grant; the same content as plain text otherwise. */
function DpLink({ to, children }: { to: string; children: ReactNode }) {
  const permissions = usePermissions()
  if (!canOpenDemandPlanningPages(permissions)) return <>{children}</>
  return (
    <Link to={to} className="text-primary underline-offset-2 hover:underline" data-cc-supply-dp={to}>
      {children}
    </Link>
  )
}

function SectionHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** The sentence a section shows in place of its tables when its answer is not available. */
function NotAvailable({ text, attr }: { text: string; attr: string }) {
  return (
    <p className="text-sm text-muted-foreground" role="status" data-cc-supply-na={attr}>
      {text}
    </p>
  )
}

function Head({ heads }: { heads: { label: string; end?: boolean }[] }) {
  return (
    <thead>
      <tr className="border-b border-border/60 text-xs text-muted-foreground">
        {heads.map((h, i) => (
          <th key={i} scope="col" className={`py-1.5 font-medium ${h.end ? 'text-end' : 'text-start'}`}>
            {h.label}
          </th>
        ))}
      </tr>
    </thead>
  )
}

/** A figure cell: one machine value, isolated, at the end. */
function Num({ children }: { children: ReactNode }) {
  return (
    <td className="py-1 text-end tabular-nums">
      <Ltr>{children}</Ltr>
    </td>
  )
}

/** A figure isolated by its kind (bidi.md): a number as a machine value, the page's words in their own direction. */
export function FigureValue({ value }: { value: SupplyFigureText }) {
  return value.kind === 'number' ? <Ltr>{value.text}</Ltr> : <bdi>{value.text}</bdi>
}

/** A figure cell whose value may be words in place of a number. */
function FigureCell({ value }: { value: SupplyFigureText }) {
  return (
    <td className="py-1 text-end tabular-nums">
      <FigureValue value={value} />
    </td>
  )
}

/** A cell of words around an isolated value (the value isolated inside the sentence with `fsi`). */
function Words({ children }: { children: ReactNode }) {
  return <td className="py-1 text-end tabular-nums">{children}</td>
}

/** An item code and its name, the code isolated as a machine value, the name in its own direction. */
function ItemCell({ item, name }: { item: string; name: string }) {
  return (
    <span className="flex flex-col">
      <Ltr>{item}</Ltr>
      {name && (
        <span className="text-xs text-muted-foreground">
          <bdi>{name}</bdi>
        </span>
      )}
    </span>
  )
}

// ── What is owed ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * What is owed (4768): units and value over the last days, the share with an expected date, by warehouse (head office
 * only), region and category, and the items with the most units owed. A restricted reader's figures are over their stores.
 */
export function OwedSection({ owed, t }: { owed: CcSupplyOwed; t: CcT }) {
  const note = owed.available ? t('supply.owed.note', { days: fsi(owed.days), from: fsi(owed.from), to: fsi(owed.to) }) : undefined
  return (
    <section className="flex flex-col gap-3" data-cc-supply-section="owed">
      <SectionHead title={t('supply.owed.title')} note={note} />
      {!owed.available ? (
        <NotAvailable attr="owed" text={t('supply.owed.notAvailable')} />
      ) : (
        <>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4" data-cc-supply-owed-total>
            <OwedTotal label={t('supply.owed.units')} attr="units">
              <DpLink to={dpHref('unmet')}>
                <Ltr>{count(owed.total.units)}</Ltr>
              </DpLink>
            </OwedTotal>
            <OwedTotal label={t('supply.owed.lines')} attr="lines">
              <Ltr>{count(owed.total.lines)}</Ltr>
            </OwedTotal>
            <OwedTotal label={t('supply.owed.value')} attr="value">
              <DpLink to={dpHref('unmet')}>
                <Ltr>{sar(owed.total.value, t)}</Ltr>
              </DpLink>
            </OwedTotal>
            <OwedTotal label={t('supply.owed.expectedShare')} attr="expected">
              <FigureValue value={expectedShareText(owed, owed.total, t)} />
            </OwedTotal>
          </dl>
          {!owed.expectedAvailable && <p className="text-xs text-muted-foreground">{t('supply.owed.expectedOffNote')}</p>}
          <div className="grid gap-6 xl:grid-cols-3">
            {owed.warehouses.length > 0 && <OwedTable by="warehouse" owed={owed} figures={owed.warehouses} t={t} />}
            {owed.regions.length > 0 && <OwedTable by="region" owed={owed} figures={owed.regions} t={t} />}
            {owed.categories.length > 0 && <OwedTable by="category" owed={owed} figures={owed.categories} t={t} />}
          </div>
          {owed.items.length > 0 ? <OwedItems owed={owed} t={t} /> : <p className="text-sm text-muted-foreground">{t('supply.owed.none')}</p>}
        </>
      )}
    </section>
  )
}

function OwedTotal({ label, attr, children }: { label: string; attr: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3" data-cc-supply-owed={attr}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums text-foreground">{children}</dd>
    </div>
  )
}

function OwedTable({ by, owed, figures, t }: { by: 'warehouse' | 'region' | 'category'; owed: CcSupplyOwed; figures: readonly CcSupplyOwedFigure[]; t: CcT }) {
  const name = (key: string): ReactNode => (by === 'warehouse' ? <Ltr>{key}</Ltr> : <bdi>{nameOf(by, key, t)}</bdi>)
  return (
    <div className="flex flex-col gap-1" data-cc-supply-owed-by={by}>
      <h3 className="text-sm font-semibold text-foreground">{t(`supply.owed.by.${by}`)}</h3>
      <table className="w-full text-sm">
        <caption className="sr-only">{t(`supply.owed.caption.${by}`)}</caption>
        <Head
          heads={[
            { label: t(`supply.owed.head.${by}`) },
            { label: t('supply.owed.head.units'), end: true },
            { label: t('supply.owed.head.value'), end: true },
            { label: t('supply.owed.head.expectedShare'), end: true },
          ]}
        />
        <tbody>
          {figures.map((f) => (
            <tr key={f.key} className="border-b border-border/40" data-cc-supply-owed-row={f.key}>
              <th scope="row" className="py-1 text-start font-normal">
                {name(f.key)}
              </th>
              <Num>{count(f.units)}</Num>
              <Num>{sar(f.value, t)}</Num>
              <FigureCell value={expectedShareText(owed, f, t)} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function OwedItems({ owed, t }: { owed: CcSupplyOwed; t: CcT }) {
  return (
    <div className="flex flex-col gap-1" data-cc-supply-owed-items>
      <h3 className="text-sm font-semibold text-foreground">{t('supply.owed.items.title')}</h3>
      <table className="w-full text-sm">
        <caption className="sr-only">{t('supply.owed.items.caption')}</caption>
        <Head
          heads={[
            { label: t('supply.owed.items.item') },
            { label: t('supply.owed.items.stores'), end: true },
            { label: t('supply.owed.head.units'), end: true },
            { label: t('supply.owed.head.value'), end: true },
            { label: t('supply.owed.items.expectedOn'), end: true },
          ]}
        />
        <tbody>
          {owed.items.map((i) => (
            <tr key={i.item} className="border-b border-border/40" data-cc-supply-owed-item={i.item}>
              <th scope="row" className="py-1 text-start font-normal">
                <ItemCell item={i.item} name={i.description} />
              </th>
              <Num>{count(i.stores)}</Num>
              <Num>{count(i.units)}</Num>
              <Num>{sar(i.value, t)}</Num>
              <td className="py-1 text-end tabular-nums">
                {!owed.expectedAvailable ? t('supply.owed.expectedOff') : i.expectedOn ? <Ltr>{i.expectedOn}</Ltr> : t('supply.owed.noDate')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Shortages coming ───────────────────────────────────────────────────────────────────────────────────────────────

/** Shortages coming (4768): per warehouse, the items it runs out of within the days, with the day and whether a delivery is expected. */
export function ShortagesSection({ shortages, t }: { shortages: CcSupplyShortages; t: CcT }) {
  return (
    <section className="flex flex-col gap-3" data-cc-supply-section="shortages">
      <SectionHead title={t('supply.shortages.title')} note={shortages.available ? t('supply.shortages.note', { days: fsi(shortages.days) }) : undefined} />
      {!shortages.available ? (
        <NotAvailable attr="shortages" text={t('supply.shortages.notAvailable')} />
      ) : shortages.warehouses.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('supply.shortages.none', { days: fsi(shortages.days) })}</p>
      ) : (
        shortages.warehouses.map((w) => (
          <div key={w.warehouse} className="flex flex-col gap-1" data-cc-supply-shortages-of={w.warehouse}>
            <h3 className="flex flex-wrap items-baseline gap-x-3 text-sm font-semibold text-foreground">
              <DpLink to={dpHref('shortages', { warehouse: w.warehouse })}>
                <Ltr>{w.warehouse}</Ltr>
              </DpLink>
              <span className="text-xs font-normal text-muted-foreground">
                {t('supply.shortages.count', { items: fsi(count(w.count)), day: fsi(w.day) })}
              </span>
            </h3>
            {w.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('supply.shortages.none', { days: fsi(shortages.days) })}</p>
            ) : (
              <table className="w-full text-sm">
                <caption className="sr-only">{t('supply.shortages.caption')}</caption>
                <Head
                  heads={[
                    { label: t('supply.shortages.head.item') },
                    { label: t('supply.shortages.head.runsOutOn'), end: true },
                    { label: t('supply.shortages.head.daysAway'), end: true },
                    { label: t('supply.shortages.head.delivery'), end: true },
                    { label: t('supply.shortages.head.units'), end: true },
                    { label: t('supply.shortages.head.stores'), end: true },
                  ]}
                />
                <tbody>
                  {w.items.map((i) => (
                    <tr key={`${i.item}|${i.storageLocation}`} className="border-b border-border/40" data-cc-supply-shortage={i.item}>
                      <th scope="row" className="py-1 text-start font-normal">
                        <DpLink to={dpHref('projection', { warehouse: w.warehouse, item: i.item, location: i.storageLocation })}>
                          <ItemCell item={i.item} name={i.itemName} />
                        </DpLink>
                      </th>
                      <Num>{i.runsOutOn}</Num>
                      <Num>{count(i.daysAway)}</Num>
                      <td className="py-1 text-end" data-cc-supply-delivery={i.noDeliveryExpected ? 'none' : 'expected'}>
                        {i.noDeliveryExpected ? t('supply.shortages.noDelivery') : t('supply.shortages.nextDelivery', { date: fsi(i.nextDeliveryOn) })}
                      </td>
                      <Num>{count(i.unitsAffected)}</Num>
                      <Num>{count(i.stores.length)}</Num>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))
      )}
    </section>
  )
}

// ── Inbound ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Inbound (4769): due this week and late per warehouse, the late lines, and the suppliers whose lead time slipped. */
export function InboundSection({ inbound, t }: { inbound: CcSupplyInbound; t: CcT }) {
  return (
    <section className="flex flex-col gap-3" data-cc-supply-section="inbound">
      <SectionHead title={t('supply.inbound.title')} note={inbound.available ? t('supply.inbound.note', { today: fsi(inbound.today) }) : undefined} />
      {!inbound.available ? (
        <NotAvailable attr="inbound" text={t('supply.inbound.notAvailable')} />
      ) : (
        <>
          {inbound.warehouses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('supply.inbound.none')}</p>
          ) : (
            <table className="w-full text-sm" data-cc-supply-inbound-warehouses>
              <caption className="sr-only">{t('supply.inbound.caption')}</caption>
              <Head
                heads={[
                  { label: t('supply.inbound.head.warehouse') },
                  { label: t('supply.inbound.head.dueLines'), end: true },
                  { label: t('supply.inbound.head.dueUnits'), end: true },
                  { label: t('supply.inbound.head.dueValue'), end: true },
                  { label: t('supply.inbound.head.lateLines'), end: true },
                  { label: t('supply.inbound.head.lateValue'), end: true },
                ]}
              />
              <tbody>
                {inbound.warehouses.map((w) => (
                  <tr key={w.warehouse} className="border-b border-border/40" data-cc-supply-inbound-of={w.warehouse}>
                    <th scope="row" className="py-1 text-start font-normal">
                      <DpLink to={dpHref('inbound', { warehouse: w.warehouse })}>
                        <Ltr>{w.warehouse}</Ltr>
                      </DpLink>
                    </th>
                    <Num>{count(w.dueLines)}</Num>
                    <Num>{count(w.dueUnits)}</Num>
                    <Num>{sar(w.dueValue, t)}</Num>
                    <Num>{count(w.lateLines)}</Num>
                    <Num>{sar(w.lateValue, t)}</Num>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {inbound.late.length > 0 && <LateLines inbound={inbound} t={t} />}
        </>
      )}
      <Slipped slipped={inbound.slipped} t={t} />
    </section>
  )
}

function LateLines({ inbound, t }: { inbound: CcSupplyInbound; t: CcT }) {
  return (
    <div className="flex flex-col gap-1" data-cc-supply-late>
      <h3 className="text-sm font-semibold text-foreground">{t('supply.inbound.late.title')}</h3>
      <table className="w-full text-sm">
        <caption className="sr-only">{t('supply.inbound.late.caption')}</caption>
        <Head
          heads={[
            { label: t('supply.inbound.head.warehouse') },
            { label: t('supply.inbound.late.order') },
            { label: t('supply.inbound.late.supplier') },
            { label: t('supply.inbound.late.item') },
            { label: t('supply.inbound.late.expected'), end: true },
            { label: t('supply.inbound.late.daysLate'), end: true },
            { label: t('supply.inbound.late.openQty'), end: true },
            { label: t('supply.inbound.late.value'), end: true },
            { label: t('supply.inbound.late.storesOwed'), end: true },
          ]}
        />
        <tbody>
          {inbound.late.map((l) => (
            <tr key={`${l.warehouse}|${l.document}|${l.line}`} className="border-b border-border/40" data-cc-supply-late-line={`${l.document}|${l.line}`}>
              <th scope="row" className="py-1 text-start font-normal">
                <DpLink to={dpHref('inbound', { warehouse: l.warehouse })}>
                  <Ltr>{l.warehouse}</Ltr>
                </DpLink>
              </th>
              <td className="py-1">
                <Ltr>{formatPair(l.document, l.line)}</Ltr>
              </td>
              <td className="py-1">
                <bdi>{l.supplierName || l.supplier}</bdi>
              </td>
              <td className="py-1">
                <ItemCell item={l.item} name={l.itemName} />
              </td>
              <Num>{l.expected}</Num>
              <td className="py-1 text-end tabular-nums" data-cc-supply-overdue={l.overdue ? 'true' : undefined}>
                <Ltr>{count(l.daysLate)}</Ltr>
                {l.overdue && <span className="ms-1 text-xs text-muted-foreground">{t('supply.inbound.late.overdue')}</span>}
              </td>
              <Num>{count(l.openQty)}</Num>
              <Num>{sar(l.value, t)}</Num>
              <Num>{count(l.storesOwed)}</Num>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The suppliers whose lead time slipped: "not enough history yet" until an earlier week is stored. */
function Slipped({ slipped, t }: { slipped: CcSupplyInbound['slipped']; t: CcT }) {
  return (
    <div className="flex flex-col gap-1" data-cc-supply-slipped>
      <h3 className="text-sm font-semibold text-foreground">{t('supply.slipped.title')}</h3>
      {!slipped.available ? (
        <NotAvailable attr="slipped" text={t('supply.slipped.notAvailable')} />
      ) : !slipped.enoughHistory ? (
        <p className="text-sm text-muted-foreground" data-cc-supply-slipped-history>
          {t('supply.slipped.notEnoughHistory')}
        </p>
      ) : slipped.suppliers.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('supply.slipped.none')}</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{t('supply.slipped.caption', { week: fsi(slipped.week) })}</caption>
          <Head
            heads={[
              { label: t('supply.slipped.supplier') },
              { label: t('supply.slipped.warehouse') },
              { label: t('supply.slipped.earlier'), end: true },
              { label: t('supply.slipped.now'), end: true },
              { label: t('supply.slipped.slip'), end: true },
              { label: t('supply.slipped.receipts'), end: true },
            ]}
          />
          <tbody>
            {slipped.suppliers.map((s) => (
              <tr key={`${s.supplier}|${s.warehouse}`} className="border-b border-border/40" data-cc-supply-slip={s.supplier}>
                <th scope="row" className="py-1 text-start font-normal">
                  <DpLink to={dpHref('suppliers', { warehouse: s.warehouse })}>
                    <bdi>{s.supplierName || s.supplier}</bdi>
                  </DpLink>
                </th>
                <td className="py-1">
                  <Ltr>{s.warehouse}</Ltr>
                </td>
                <Words>{t('supply.slipped.days', { value: fsi(fixed(s.earlierMedianDays, 1)) })}</Words>
                <Words>{t('supply.slipped.days', { value: fsi(fixed(s.medianDays, 1)) })}</Words>
                <Words>{t('supply.slipped.days', { value: fsi(fixed(s.slipDays, 1)) })}</Words>
                <Num>{count(s.receipts)}</Num>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

// ── The cards ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The cards the route returned (4770), each with its figures; a card not returned is not drawn. */
export function SupplyCards({ cards, t }: { cards: readonly SupplyCardView[]; t: CcT }) {
  if (cards.length === 0) return null
  return (
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-cc-supply-cards>
      {cards.map((card) => (
        <article key={card.key} className="rounded-lg border border-border bg-card p-3 text-sm" data-cc-supply-card={card.key}>
          <h3 className="mb-2 font-semibold text-foreground">{t(`supply.card.${card.key}.title`)}</h3>
          <dl className="flex flex-col gap-1">
            {card.figures.map((f) => {
              const kind = cardFigureKind(f.name)
              const value = kind === 'money' ? sar(f.value, t) : kind === 'change' ? sarChange(f.value, t) : kind === 'share' ? percent(f.value, t) : count(f.value)
              return (
                <div key={f.name} className="flex items-baseline justify-between gap-2" data-cc-supply-card-figure={f.name}>
                  <dt className="text-muted-foreground">{t(`supply.card.${card.key}.${f.name}`)}</dt>
                  <dd className="tabular-nums text-foreground">
                    <Ltr>{value}</Ltr>
                  </dd>
                </div>
              )
            })}
          </dl>
        </article>
      ))}
    </section>
  )
}

// ── Forecast accuracy (oms 1050; BackOffice spec 4791 ticket 4799) ───────────────────────────────────────────────────

/** A speed class by its label, its code beside it (decision O26: daily/weekly/monthly/rarer; never a grade or a health class). */
function SpeedClassCell({ code, t }: { code: string; t: CcT }) {
  return (
    <span data-cc-forecast-class={code}>
      <bdi>{t(`supply.forecast.speedClass.${code}`, { defaultValue: code })}</bdi>{' '}
      <span className="text-xs text-muted-foreground">
        (<Ltr>{code}</Ltr>)
      </span>
    </span>
  )
}

/** The error as a share of sales, or the words when nothing was sold, or when the class was not measured there. */
function errorText(cell: ForecastCell, t: CcT): SupplyFigureText {
  if (!cell.measured) return { kind: 'words', text: t('supply.forecast.notMeasured') }
  return cell.error == null ? { kind: 'words', text: t('supply.forecast.nothingSold') } : { kind: 'number', text: percent(cell.error, t) }
}

/**
 * The bias in words — which way the forecast leaned — with its size isolated inside the sentence. No colour carries it. A
 * class not measured there says so, as its error does, never "nothing sold".
 */
function BiasCell({ cell, t }: { cell: ForecastCell; t: CcT }) {
  const value = cell.bias == null ? '' : percent(Math.abs(cell.bias), t)
  return (
    <td className="py-1 text-end" data-cc-forecast-bias={cell.biasWord}>
      {cell.measured ? t(`supply.forecast.bias.${cell.biasWord}`, { value: fsi(value) }) : t('supply.forecast.notMeasured')}
    </td>
  )
}

function ForecastFigureCells({ cell, t }: { cell: ForecastCell; t: CcT }) {
  return (
    <>
      <Num>{cell.storeItems == null ? '' : count(cell.storeItems)}</Num>
      <FigureCell value={errorText(cell, t)} />
      <BiasCell cell={cell} t={t} />
    </>
  )
}

const FORECAST_FIGURE_HEADS = (t: CcT) => [
  { label: t('supply.forecast.head.storeItems'), end: true },
  { label: t('supply.forecast.head.error'), end: true },
  { label: t('supply.forecast.head.bias'), end: true },
]

/**
 * Forecast accuracy (4799): the forecast's error and bias per speed class over every warehouse, per warehouse and class, per
 * class and category, and the 13 weeks behind (one night a week). "Not available yet" under 28 days of averages. Absent
 * (not drawn) when the room carries no `forecast` — the switch off, or a reader restricted to their stores. Error and bias
 * are shares of the units sold; the bias reads in words (ordered too much, too little). Ink only.
 */
export function ForecastSection({ view, t }: { view: Exclude<ForecastSectionView, { state: 'absent' }>; t: CcT }) {
  if (view.state === 'readFailed')
    return (
      <section className="flex flex-col gap-3" data-cc-supply-section="forecast">
        <SectionHead title={t('supply.forecast.title')} />
        <NotAvailable attr="forecast-read-failed" text={t('supply.forecast.readFailed')} />
      </section>
    )
  if (view.state === 'notYet')
    return (
      <section className="flex flex-col gap-3" data-cc-supply-section="forecast">
        <SectionHead title={t('supply.forecast.title')} />
        <NotAvailable attr="forecast" text={t('supply.forecast.notYet', { needed: fsi(count(view.daysNeeded)), kept: fsi(count(view.daysKept)) })} />
        {view.keptSince && <p className="text-xs text-muted-foreground">{t('supply.forecast.notYetSince', { date: fsi(view.keptSince) })}</p>}
      </section>
    )
  const categoryName = (key: string) => (key && key !== CC_SUPPLY_NO_CATEGORY ? key : t('supply.forecast.noCategory'))
  return (
    <section className="flex flex-col gap-3" data-cc-supply-section="forecast">
      <SectionHead title={t('supply.forecast.title')} note={t('supply.forecast.note', { night: fsi(view.night) })} />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="flex flex-col gap-1" data-cc-forecast-chain>
          <h3 className="text-sm font-semibold text-foreground">{t('supply.forecast.chain')}</h3>
          <table className="w-full text-sm [&_td]:pe-3 [&_th]:pe-3">
            <caption className="sr-only">{t('supply.forecast.caption.chain')}</caption>
            <Head heads={[{ label: t('supply.forecast.head.class') }, ...FORECAST_FIGURE_HEADS(t)]} />
            <tbody>
              {view.chain.map((cell) => (
                <tr key={cell.speedClass} className="border-b border-border/40" data-cc-forecast-row={cell.speedClass}>
                  <th scope="row" className="py-1 text-start font-normal">
                    <SpeedClassCell code={cell.speedClass} t={t} />
                  </th>
                  <ForecastFigureCells cell={cell} t={t} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {view.warehouses.length > 0 && (
          <div className="flex flex-col gap-1" data-cc-forecast-warehouses>
            <h3 className="text-sm font-semibold text-foreground">{t('supply.forecast.byWarehouse')}</h3>
            <table className="w-full text-sm [&_td]:pe-3 [&_th]:pe-3">
              <caption className="sr-only">{t('supply.forecast.caption.warehouse')}</caption>
              <Head heads={[{ label: t('supply.forecast.head.warehouse') }, { label: t('supply.forecast.head.class') }, ...FORECAST_FIGURE_HEADS(t)]} />
              <tbody>
                {view.warehouses.flatMap((w) => {
                  const cells = w.cells.filter((c) => c.storeItems != null)
                  return cells.map((cell, i) => (
                    <tr key={`${w.warehouse}|${cell.speedClass}`} className="border-b border-border/40" data-cc-forecast-warehouse={`${w.warehouse}|${cell.speedClass}`}>
                      {i === 0 && (
                        <th scope="rowgroup" rowSpan={cells.length} className="py-1 text-start align-top font-normal">
                          <Ltr>{w.warehouse}</Ltr>
                        </th>
                      )}
                      <td className="py-1 text-start">
                        <SpeedClassCell code={cell.speedClass} t={t} />
                      </td>
                      <ForecastFigureCells cell={cell} t={t} />
                    </tr>
                  ))
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {view.categories.length > 0 && (
        <div className="flex flex-col gap-1" data-cc-forecast-categories>
          <h3 className="text-sm font-semibold text-foreground">{t('supply.forecast.byCategory')}</h3>
          <table className="w-full text-sm [&_td]:pe-3 [&_th]:pe-3">
            <caption className="sr-only">{t('supply.forecast.caption.category')}</caption>
            <Head heads={[{ label: t('supply.forecast.head.class') }, { label: t('supply.forecast.head.category') }, ...FORECAST_FIGURE_HEADS(t)]} />
            <tbody>
              {view.categories.flatMap((g) =>
                g.rows.map((row, i) => (
                  <tr key={`${g.speedClass}|${row.category}`} className="border-b border-border/40" data-cc-forecast-category={`${g.speedClass}|${row.category}`}>
                    {i === 0 && (
                      <th scope="rowgroup" rowSpan={g.rows.length} className="py-1 text-start align-top font-normal">
                        <SpeedClassCell code={g.speedClass} t={t} />
                      </th>
                    )}
                    <td className="py-1 text-start">
                      <bdi>{categoryName(row.category)}</bdi>
                    </td>
                    <ForecastFigureCells cell={row} t={t} />
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      )}
      <ForecastWeeks view={view} t={t} />
    </section>
  )
}

/** The 13 weeks behind: per week, the latest stored night's error and bias per class; a week with no night says so. */
function ForecastWeeks({ view, t }: { view: Extract<ForecastSectionView, { state: 'ready' }>; t: CcT }) {
  return (
    <div className="flex flex-col gap-1" data-cc-forecast-weeks>
      <SectionHead title={t('supply.forecast.weeks.title')} note={t('supply.forecast.weeks.note')} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm [&_td]:pe-3 [&_th]:pe-3">
          <caption className="sr-only">{t('supply.forecast.caption.weeks')}</caption>
          <thead>
            <tr className="border-b border-border/60 text-xs text-muted-foreground">
              <th scope="col" className="py-1.5 text-start font-medium">
                {t('supply.forecast.head.week')}
              </th>
              {view.classes.map((c) => (
                <th key={c} scope="col" className="py-1.5 text-end font-medium">
                  <SpeedClassCell code={c} t={t} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.weeks.map((w) => (
              <tr key={w.weekEnding} className="border-b border-border/40" data-cc-forecast-week={w.weekEnding}>
                <th scope="row" className="py-1 text-start font-normal">
                  <Ltr>{w.weekEnding}</Ltr>
                </th>
                {w.cells.length === 0 ? (
                  <td colSpan={view.classes.length} className="py-1 text-end text-muted-foreground" data-cc-forecast-gap>
                    {t('supply.forecast.weeks.gap')}
                  </td>
                ) : (
                  w.cells.map((cell) => (
                    <td key={cell.speedClass} className="py-1 text-end" data-cc-forecast-week-cell={cell.speedClass}>
                      <span className="flex flex-col items-end">
                        <span className="tabular-nums">
                          <FigureValue value={errorText(cell, t)} />
                        </span>
                        {cell.bias != null && (
                          <span className="text-xs text-muted-foreground" data-cc-forecast-bias={cell.biasWord}>
                            {t(`supply.forecast.bias.${cell.biasWord}`, { value: fsi(percent(Math.abs(cell.bias), t)) })}
                          </span>
                        )}
                      </span>
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

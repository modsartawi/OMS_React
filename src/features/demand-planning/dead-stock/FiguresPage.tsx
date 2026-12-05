import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import { canViewDeadStock, deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { deadStockFiguresHref, deadStockHref } from '@/core/demand-planning-routes'
import type { DeadLedger, DeadLedgerChild, DeadLedgerMeasures } from '@/core/models/demand-planning-dead-stock'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { deadStockApi, deadStockKeys } from './api'
import { dayOf, qty } from './dead-stock'
import { LINK } from './link'
import {
  LEDGER_COLUMNS,
  LEDGER_WEEKS,
  childTarget,
  figuresTarget,
  ledgerNotes,
  ledgerRows,
  printedFigures,
  riyals,
  shareText,
  signed,
  type FiguresTarget,
} from './ledger'

const NS = 'demand-planning-dead-stock'

/**
 * Demand planning — the dead-stock figures (oms 1052, BackOffice spec 4802 ticket 4810): the value of the stock that no
 * longer sells for the chain, a region or a store, with 13 weeks behind it: what entered and what left each week by
 * route (sold, transferred, returned, written down, other), and the two eight-week measures (what a transfer sold, what
 * the warehouse reissued of a return). The chain lists its regions, a region its stores.
 *
 * Route: `GET DemandPlanning/DeadStock/Ledger`, behind `DemandPlanningDeadStock:01`; absent (a bare 404) while the
 * ledger's switch is off. Every figure is the server's: the row explains its own change because the night keeps
 * `opening + entered - the five exits = closing`, and a week is printed to the riyal so that the printed row adds up too.
 */
export default function FiguresPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewDeadStock} ns={NS} title={t('figures.title')} subtitle={t('figures.subtitle')}>
      <Figures />
    </ScreenGate>
  )
}

function Figures() {
  const { t } = useTranslation(NS)
  const [params] = useSearchParams()
  const target = figuresTarget(params)
  const ledger = useQuery({
    queryKey: deadStockKeys.ledger(target.by, target.key),
    queryFn: () => deadStockApi.ledger(target, LEDGER_WEEKS),
    retry: false,
  })

  if (deadStockAbsent(ledger.error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-figures-off="">
        {t('figures.off')}
      </p>
    )
  return (
    <div className="flex min-w-0 flex-col gap-4" data-dp-figures={target.by}>
      <Trail target={target} name={ledger.data?.name ?? ''} />
      {ledger.isError ? (
        <ErrorBanner className="p-2.5" title={t('figures.failedTitle')} message={apiErrorMessage(ledger.error, t('figures.failed'))} />
      ) : !ledger.data ? (
        <p className="text-sm text-muted-foreground">{t('figures.loading')}</p>
      ) : !ledger.data.day ? (
        <p className="text-sm text-muted-foreground" data-dp-figures-none="">
          {t('figures.none')}
        </p>
      ) : (
        <Body data={ledger.data} target={target} />
      )}
    </div>
  )
}

/** Where the figures are: the chain, then the region, then the store, each step back a link. */
function Trail({ target, name }: { target: FiguresTarget; name: string }) {
  const { t } = useTranslation(NS)
  const region = target.by === 'region' ? target.key : target.region
  // The stores with no region are a scope of their own, named in words.
  const noRegion = target.by === 'region' && !target.key
  return (
    <nav className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-label={t('figures.trailAria')} data-dp-figures-trail="">
      {target.by === 'chain' ? (
        <span className="font-semibold">{t('figures.scope.chain')}</span>
      ) : (
        <Link to={deadStockFiguresHref()} className={LINK}>
          {t('figures.scope.chain')}
        </Link>
      )}
      {noRegion && (
        <>
          <span aria-hidden className="text-muted-foreground">
            ›
          </span>
          <span className="font-semibold">{t('figures.scope.noRegion')}</span>
        </>
      )}
      {region && (
        <>
          <span aria-hidden className="text-muted-foreground">
            ›
          </span>
          {target.by === 'region' ? (
            <span className="font-semibold">
              <Trans t={t} i18nKey="figures.scope.region" values={{ region }} components={{ r: <bdi /> }} />
            </span>
          ) : (
            <Link to={deadStockFiguresHref({ by: 'region', key: region })} className={LINK}>
              <Trans t={t} i18nKey="figures.scope.region" values={{ region }} components={{ r: <bdi /> }} />
            </Link>
          )}
        </>
      )}
      {target.by === 'store' && (
        <>
          <span aria-hidden className="text-muted-foreground">
            ›
          </span>
          <span className="font-semibold">
            <Trans t={t} i18nKey="figures.scope.store" values={{ store: target.key }} components={{ s: <Ltr /> }} />{' '}
            {name && <bdi className="font-normal">{name}</bdi>}
          </span>
        </>
      )}
    </nav>
  )
}

/** A change in words: signed, or "not known yet" — never 0 for unknown. */
function Change({ value }: { value: number | null }) {
  const { t } = useTranslation(NS)
  const text = signed(value)
  return text === null ? <span className="text-muted-foreground">{t('figures.summary.unknown')}</span> : <Ltr>{text}</Ltr>
}

function Body({ data, target }: { data: DeadLedger; target: FiguresTarget }) {
  const { t, i18n } = useTranslation(NS)
  const band = data.band ? (i18n.language.startsWith('ar') ? data.band.ar : data.band.en) : ''
  return (
    <>
      <div className="flex flex-col gap-1 text-xs text-muted-foreground" data-dp-figures-top="">
        <p>
          <Trans t={t} i18nKey="figures.night" values={{ day: dayOf(data.day) }} components={{ d: <Ltr /> }} />
        </p>
        {ledgerNotes(data).map((note) => (
          <p key={note} className="text-foreground" data-dp-figures-note={note}>
            <Trans t={t} i18nKey={`figures.note.${note}`} values={{ day: dayOf(data.listDay) }} components={{ d: <Ltr /> }} />
          </p>
        ))}
        {band ? (
          <p data-dp-figures-restricted="">
            <bdi>{band}</bdi>
          </p>
        ) : (
          data.restricted && <p data-dp-figures-restricted="">{t('figures.restricted')}</p>
        )}
      </div>

      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm" data-dp-figures-summary="">
        <Figure label={t('figures.summary.value')} marker={{ 'data-dp-figures-value': '' }}>
          <Ltr>{riyals(data.value)}</Ltr>
        </Figure>
        <Figure label={t('figures.summary.change4w')} marker={{ 'data-dp-figures-change': '' }}>
          <Change value={data.change4w} />
          {/* The night the change (and every child's) is measured from: "four weeks" is the nearest night the ledger holds. */}
          {data.change4w !== null && data.referenceDay && (
            <span className="block text-xs font-normal text-muted-foreground" data-dp-figures-since="">
              <Trans t={t} i18nKey="figures.summary.since" values={{ day: dayOf(data.referenceDay) }} components={{ d: <Ltr /> }} />
            </span>
          )}
        </Figure>
        <Figure label={t('figures.summary.lines')} marker={{ 'data-dp-figures-lines': '' }}>
          <Ltr>{qty(data.lines)}</Ltr>
        </Figure>
        <Figure label={t('figures.summary.units')} marker={{ 'data-dp-figures-units': '' }}>
          <Ltr>{qty(data.units)}</Ltr>
        </Figure>
      </dl>
      {target.by === 'store' && (
        <p className="text-sm">
          <Link to={deadStockHref({ store: target.key })} className={LINK} data-dp-figures-store-list="">
            {t('figures.storeList')}
          </Link>
        </p>
      )}

      <Weeks data={data} />
      <Measures measures={data.measures} />
      {target.by !== 'store' && data.children.length > 0 && <Children data={data} />}
    </>
  )
}

function Figure({ label, marker, children }: { label: string; marker: Record<string, string>; children: ReactNode }) {
  return (
    <div className="flex flex-col" {...marker}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  )
}

/**
 * The ledger: one row a week, the oldest first, the server's figures printed to the riyal so that each row adds up
 * (`printedFigures`). Nine columns of fixed share.
 */
function Weeks({ data }: { data: DeadLedger }) {
  const { t } = useTranslation(NS)
  const rows = ledgerRows(data)
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-4" data-dp-figures-weeks="">
      <h3 className="text-sm font-semibold">{t('figures.ledger.title')}</h3>
      <p className="text-xs text-muted-foreground">{t('figures.ledger.equation')}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('figures.ledger.empty')}</p>
      ) : (
        // The opening and the closing are the long figures: they take the wider columns, so a nine-figure value stays on
        // one line at a store's screen width (smaller type under 1024).
        <table className="w-full table-fixed text-[11px] lg:text-xs" data-dp-ledger="">
          <colgroup>
            <col className="w-[12%]" />
            {LEDGER_COLUMNS.map((c) => (
              <col key={c} className={c === 'opening' || c === 'closing' ? 'w-[13.5%]' : undefined} />
            ))}
          </colgroup>
          <thead className="text-muted-foreground">
            <tr className="border-b border-border align-bottom">
              <th scope="col" className="break-words py-1.5 pe-2 text-start font-medium">
                {t('figures.ledger.col.week')}
              </th>
              {LEDGER_COLUMNS.map((c) => (
                <th key={c} scope="col" className="break-words py-1.5 ps-1 text-end font-medium" data-dp-ledger-col={c}>
                  {t(`figures.ledger.col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.weekEnding} className="border-b border-border/50 align-top" data-dp-ledger-week={row.weekEnding}>
                <th scope="row" className="break-words py-1.5 pe-2 text-start font-normal">
                  <Ltr>{row.weekEnding}</Ltr>
                  {row.partialNights !== null && (
                    <span className="block text-muted-foreground" data-dp-ledger-partial="">
                      <Trans
                        t={t}
                        i18nKey="figures.ledger.nights"
                        values={{ nights: String(row.partialNights) }}
                        components={{ n: <Ltr /> }}
                      />
                    </span>
                  )}
                  {row.baseline && (
                    <span className="block text-muted-foreground" data-dp-ledger-baseline="">
                      {t('figures.ledger.baseline')}
                    </span>
                  )}
                </th>
                {printedFigures(row).map(([column, value]) => (
                  <td
                    key={column}
                    className={`break-words py-1.5 ps-1 text-end tabular-nums ${column === 'closing' ? 'font-semibold' : ''}`}
                    data-dp-ledger-cell={column}
                  >
                    <Ltr>{riyals(value)}</Ltr>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

/** The two eight-week measures; a share is said only once something was measured. */
function Measures({ measures }: { measures: DeadLedgerMeasures }) {
  const { t } = useTranslation(NS)
  const percent = (share: number | null) => t('figures.percent', { value: shareText(share) ?? '' })
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-4" data-dp-figures-measures="">
      <h3 className="text-sm font-semibold">{t('figures.measures.title')}</h3>
      <p className="text-xs text-muted-foreground">{t('figures.measures.note')}</p>
      <p className="break-words text-sm" data-dp-measure="transfer">
        {shareText(measures.transferSoldShare) === null ? (
          t('figures.measures.transferNone')
        ) : (
          <Trans
            t={t}
            i18nKey="figures.measures.transfer"
            values={{
              share: percent(measures.transferSoldShare),
              sold: qty(measures.transferSoldQty),
              received: qty(measures.transferReceivedQty),
              measured: qty(measures.transfersMeasured),
            }}
            components={{ p: <Ltr />, s: <Ltr />, r: <Ltr />, n: <Ltr /> }}
          />
        )}
      </p>
      <p className="break-words text-sm" data-dp-measure="return">
        {shareText(measures.returnReissuedShare) === null ? (
          t('figures.measures.returnNone')
        ) : (
          <Trans
            t={t}
            i18nKey="figures.measures.return"
            values={{
              share: percent(measures.returnReissuedShare),
              reissued: qty(measures.returnReissuedQty),
              returned: qty(measures.returnReturnedQty),
              measured: qty(measures.returnsMeasured),
            }}
            components={{ p: <Ltr />, s: <Ltr />, r: <Ltr />, n: <Ltr /> }}
          />
        )}
      </p>
    </section>
  )
}

/** The chain's regions or a region's stores, the largest value first (the server's order), each opening its own figures. */
function Children({ data }: { data: DeadLedger }) {
  const { t } = useTranslation(NS)
  const ofChain = data.by === 'chain'
  const name = (child: DeadLedgerChild): ReactNode =>
    ofChain ? (
      <bdi>{child.key ? child.name || child.key : t('figures.scope.noRegion')}</bdi>
    ) : (
      <>
        <Ltr>{child.key}</Ltr> <bdi>{child.name}</bdi>
      </>
    )
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 bg-card p-4">
      <h3 className="text-sm font-semibold">{t(`figures.children.title.${ofChain ? 'chain' : 'region'}`)}</h3>
      <table className="w-full table-fixed text-xs" data-dp-figures-children="">
        <colgroup>
          <col />
          <col className="w-[11%]" />
          <col className="w-[16%]" />
          <col className="w-[15%]" />
          <col className="w-[15%]" />
          <col className="w-[15%]" />
        </colgroup>
        <thead className="text-muted-foreground">
          <tr className="border-b border-border align-bottom">
            <th scope="col" className="break-words py-1.5 pe-2 text-start font-medium">
              {t(`figures.children.col.${ofChain ? 'region' : 'store'}`)}
            </th>
            {(['lines', 'value', 'change4w', 'entered4w', 'left4w'] as const).map((c) => (
              <th key={c} scope="col" className="break-words py-1.5 ps-1 text-end font-medium">
                {t(`figures.children.col.${c}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.children.map((child) => {
            const to = childTarget(data, child)
            return (
              <tr key={child.key || '-'} className="border-b border-border/50 align-top" data-dp-figures-child={child.key}>
                <th scope="row" className="break-words py-1.5 pe-2 text-start font-normal">
                  {to ? (
                    <Link
                      to={deadStockFiguresHref(to)}
                      className={LINK}
                      title={t('figures.children.open', { name: fsi(child.name || child.key || t('figures.scope.noRegion')) })}
                    >
                      {name(child)}
                    </Link>
                  ) : (
                    name(child)
                  )}
                </th>
                <td className="py-1.5 ps-1 text-end tabular-nums">
                  <Ltr>{qty(child.lines)}</Ltr>
                </td>
                <td className="break-words py-1.5 ps-1 text-end tabular-nums">
                  <Ltr>{riyals(child.value)}</Ltr>
                </td>
                <td className="break-words py-1.5 ps-1 text-end tabular-nums">
                  <Change value={child.change4w} />
                </td>
                <td className="break-words py-1.5 ps-1 text-end tabular-nums">
                  <Ltr>{riyals(child.entered4w)}</Ltr>
                </td>
                <td className="break-words py-1.5 ps-1 text-end tabular-nums">
                  <Ltr>{riyals(child.left4w)}</Ltr>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { apiErrorMessage } from '@/core/api'
import { formatValue } from '@/core/charts/format'
import type { CcLang } from '@/core/models/command-center'
import type { PromotionBreakdownRow, PromotionFound, PromotionReading } from '@/core/models/promotion-performance'
import { PP_WHERES, withPpDrill, type PpDrill, type PpState } from '@/core/promotion-performance-routes'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { readQuery } from './api'
import { drillRequestOf, drillsOffered, openDrill } from './drill'
import CouponCodes from './CouponCodes'
import type { PpT } from './lang'

/**
 * "Going deeper" (BackOffice spec 4504 "The page", ticket 4517; 4447 decision 7, as mocked): the drill-downs under the
 * readings, over the same days and measures as the headline - by store / region / channel, by item (with "no sales
 * before" and "did not move" rows), by day, customers and invoices, and the bonus buys of a promotion number (each opens
 * that bonus buy alone). The open one lives in the address (`dd`, `by`), so a link and a saved tile open it too. Every
 * figure is the server's (BO request field `breakdown`); customers and invoices are the summary's own.
 */
export default function DrillDowns({
  promotion,
  state,
  summary,
  lang,
  t,
}: {
  promotion: PromotionFound
  state: PpState
  summary: PromotionReading
  lang: CcLang
  t: PpT
}) {
  const [params, setParams] = useSearchParams()
  const drill = openDrill(state, promotion)
  const request = drillRequestOf(promotion, state)
  const read = useQuery({ ...readQuery(request ?? { ...summary.subject, from: '', to: '' }), enabled: request !== null })
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4" data-pp-drill={drill}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-base font-semibold">{t('drill.title')}</h2>
        <span className="text-xs text-muted-foreground">{t('drill.same')}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label={t('drill.title')}>
        {drillsOffered(promotion).map((d) => (
          <Chip key={d} on={d === drill} onClick={() => setParams(withPpDrill(params, d, state.where))} data-pp-drill-option={d}>
            {d === 'bonus_buys' ? t('drill.option.bonus_buys', { number: fsi(promotion.key) }) : t(`drill.option.${d}`)}
          </Chip>
        ))}
      </div>
      {drill === 'where' && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t('drill.option.where')}>
          {PP_WHERES.map((w) => (
            <Chip key={w} on={(state.where ?? 'store') === w} onClick={() => setParams(withPpDrill(params, 'where', w))} data-pp-where={w}>
              {t(`drill.where.${w}`)}
            </Chip>
          ))}
        </div>
      )}
      {drill === 'codes' ? (
        summary.coupon ? <CouponCodes block={summary.coupon} lang={lang} t={t} inFrame /> : <p className="text-sm text-muted-foreground">{t('drill.none')}</p>
      ) : drill === 'customers' ? (
        <Customers summary={summary} lang={lang} t={t} />
      ) : read.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t('drill.loading')}
        </p>
      ) : read.isError ? (
        <ErrorBanner message={apiErrorMessage(read.error, t('drill.failed'))} />
      ) : (
        <Rows drill={drill} rows={read.data.breakdown?.rows ?? []} state={state} lang={lang} t={t} />
      )}
    </section>
  )
}

function Rows({ drill, rows, state, lang, t }: { drill: PpDrill; rows: PromotionBreakdownRow[]; state: PpState; lang: CcLang; t: PpT }) {
  const [params, setParams] = useSearchParams()
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('drill.none')}</p>
  const sar = (v: number | null) => (v === null ? t('none') : formatValue(v, 'SAR', lang))
  const share = (v: number | null) => (v === null ? t('none') : formatValue(v, 'share', lang))
  const num = (v: number, digits = 1) => new Intl.NumberFormat(`${lang}-u-nu-latn`, { maximumFractionDigits: digits }).format(v)
  const byDay = drill === 'day'
  const where = drill === 'where' ? (state.where ?? 'store') : null
  const columns: { k: string; head: string; cell: (r: PromotionBreakdownRow) => ReactNode; n?: boolean }[] = byDay
    ? [
        { k: 'day', head: t('drill.column.day'), cell: (r) => <Ltr>{r.key}</Ltr> },
        { k: 'sales', head: t('drill.column.sales'), cell: (r) => <Ltr>{sar(r.salesValue)}</Ltr>, n: true },
        { k: 'units', head: t('drill.column.units'), cell: (r) => <Ltr>{num(r.units, 0)}</Ltr>, n: true },
        { k: 'invoices', head: t('drill.column.invoices'), cell: (r) => <Ltr>{num(r.invoices, 0)}</Ltr>, n: true },
        { k: 'discount', head: t('drill.column.discount'), cell: (r) => <Ltr>{sar(r.discount)}</Ltr>, n: true },
      ]
    : [
        {
          k: 'key',
          head: t(`drill.column.${where ?? drill}`),
          cell: (r) => (
            <span className="flex flex-col">
              <span>
                <Ltr>{where === 'channel' ? t(`drill.channel.${r.key}`, { defaultValue: r.key }) : r.key}</Ltr> {r.name && <bdi>{r.name}</bdi>}
              </span>
              {r.status && (
                <span className={r.status === 'no_sales_before' ? 'text-xs text-attention-800' : 'text-xs text-muted-foreground'} data-pp-item-status={r.status}>
                  {t(`drill.status.${r.status}`)}
                </span>
              )}
            </span>
          ),
        },
        ...(where === 'store' ? [{ k: 'region', head: t('drill.column.region'), cell: (r: PromotionBreakdownRow) => <bdi>{r.region}</bdi> }] : []),
        { k: 'salesPerDay', head: t('drill.column.salesPerDay'), cell: (r) => <Ltr>{sar(r.salesPerDay)}</Ltr>, n: true },
        { k: 'invoicesPerDay', head: t('drill.column.invoicesPerDay'), cell: (r) => <Ltr>{num(r.invoicesPerDay)}</Ltr>, n: true },
        { k: 'discountPerDay', head: t('drill.column.discountPerDay'), cell: (r) => <Ltr>{sar(r.discountPerDay)}</Ltr>, n: true },
        { k: 'depth', head: t('drill.column.depth'), cell: (r) => <Ltr>{share(r.discountDepth)}</Ltr>, n: true },
        { k: 'share', head: t('drill.column.share'), cell: (r) => <Ltr>{share(r.share)}</Ltr>, n: true },
      ]
  return (
    <div className="max-h-[28rem] overflow-auto">
      <table className="w-full text-sm" data-pp-drill-table>
        <thead className="sticky top-0 bg-card">
          <tr className="border-b border-border/60 text-xs text-muted-foreground">
            {columns.map((c) => (
              <th key={c.k} scope="col" className={`px-2 py-1.5 font-medium ${c.n ? 'text-end' : 'text-start'}`}>
                {c.head}
              </th>
            ))}
            {drill === 'bonus_buys' && <th scope="col" className="px-2 py-1.5" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border/40 last:border-b-0" data-pp-drill-row={r.key}>
              {columns.map((c) => (
                <td key={c.k} className={`px-2 py-1.5 ${c.n ? 'text-end tabular-nums' : ''}`}>
                  {c.cell(r)}
                </td>
              ))}
              {drill === 'bonus_buys' && (
                <td className="px-2 py-1.5 text-end">
                  <Button variant="link" onClick={() => setParams(readAlone(params, r.key))} data-pp-read-alone={r.key}>
                    {t('drill.readAlone')}
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {drill === 'day' && <p className="pt-2 text-xs text-muted-foreground">{t('drill.dayNote')}</p>}
    </div>
  )
}

/** A bonus buy of the number, read alone (4447 decision 4): its own address, keeping the number for "Read as". */
function readAlone(params: URLSearchParams, bonusBuy: string): URLSearchParams {
  const next = new URLSearchParams()
  const number = params.get('pr')
  next.set('bb', bonusBuy)
  if (number) next.set('pr', number)
  const lang = params.get('lang')
  if (lang) next.set('lang', lang)
  return next
}

/** Customers and invoices (4447 mock): the summary's counts and basket - members counted, never named. */
function Customers({ summary, lang, t }: { summary: PromotionReading; lang: CcLang; t: PpT }) {
  const s = summary.summary
  const basket = s.basket ?? { averageInvoiceWith: null, unitsPerInvoiceWith: null, averageInvoiceWithout: null, unitsPerInvoiceWithout: null }
  const sar = (v: number | null | undefined) => (v == null ? t('none') : formatValue(v, 'SAR', lang))
  const num = (v: number | null | undefined, digits = 0) =>
    v == null ? t('none') : new Intl.NumberFormat(`${lang}-u-nu-latn`, { maximumFractionDigits: digits }).format(v)
  const tiles: [string, string, string][] = [
    ['customers', num(s.customers), t('drill.customers.customersSub')],
    ['known', s.knownCustomerShare == null ? t('none') : formatValue(s.knownCustomerShare, 'share', lang), t('drill.customers.knownSub', { invoices: fsi(num(s.invoicesWithKnownCustomer)) })],
    ['average', sar(basket.averageInvoiceWith), t('drill.customers.without', { value: fsi(sar(basket.averageInvoiceWithout)) })],
    ['units', num(basket.unitsPerInvoiceWith, 1), t('drill.customers.without', { value: fsi(num(basket.unitsPerInvoiceWithout, 1)) })],
    ['discount', sar(s.discountPerInvoice), t('drill.customers.perUnit', { value: fsi(sar(s.discountPerUnit)) })],
    ['returned', sar(s.returned?.salesValue), t('drill.customers.returnedSub', { units: fsi(num(s.returned?.units)) })],
  ]
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" data-pp-customers>
      {tiles.map(([k, value, sub]) => (
        <div key={k} className="flex min-w-0 flex-col gap-1 rounded-lg border border-border/60 p-3" data-pp-customers-tile={k}>
          <span className="text-xs text-muted-foreground">{t(`drill.customers.${k}`)}</span>
          <span className="text-xl font-semibold tracking-tight">
            <Ltr>{value}</Ltr>
          </span>
          <span className="text-xs text-muted-foreground">{sub}</span>
        </div>
      ))}
    </div>
  )
}

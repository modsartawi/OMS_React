/**
 * The Against another run tab's pure half (BackOffice spec 4504, ticket 4513; the reading is BO 4512's, decided in 4442):
 * the request the tab asks for, a pick from a suggestion or a find-box match, the measure rows, the bonus buys lined up,
 * and the run-day chart's rows. Every figure is the server's; this module only arranges them.
 */
import type {
  PromotionFound,
  PromotionReadingRequest,
  PromotionRunBonusBuy,
  PromotionRunColumn,
  PromotionRunMeasure,
  PromotionRunPick,
  PromotionRunSuggestion,
  PromotionSummary,
} from '@/core/models/promotion-performance'
import { samePick, type PpState } from '@/core/promotion-performance-routes'

/** The runs reading over the promotion's validity dates, with the address's picks (in order) and length. */
export const runsRequestOf = (found: PromotionFound, state: PpState): PromotionReadingRequest => ({
  kind: found.kind,
  key: found.key,
  scope: found.scope,
  reading: 'runs',
  from: found.validFrom,
  to: found.validTo,
  against: state.against,
  ...(state.length ? { length: state.length } : {}),
})

/** A suggestion passed back as a pick, with its days, so the column reads the very run suggested. */
export const pickOfSuggestion = (s: PromotionRunSuggestion): PromotionRunPick => ({
  kind: s.kind,
  key: s.key,
  scope: s.scope,
  ...(s.from && s.to ? { from: s.from, to: s.to } : {}),
})

/** A find-box match picked as a run ("name any other promotion"), over its validity dates. */
export const pickOfFound = (f: PromotionFound): PromotionRunPick => ({
  kind: f.kind,
  key: f.key,
  scope: f.scope,
  ...(f.validFrom && f.validTo ? { from: f.validFrom, to: f.validTo } : {}),
})

export const isPicked = (picked: readonly PromotionRunPick[], run: { kind: string; key: string; scope: PromotionRunPick['scope'] }): boolean =>
  picked.some((p) => samePick(p, run))

/** How a measure's value is written: money, a share, a figure with two decimals, a whole count. */
export type RunUnit = 'SAR' | 'share' | 'decimal' | 'count'

/** The six headline rows (4442 (7)), in the server's order, each with its unit. */
export const HEADLINE: readonly { measure: PromotionRunMeasure; unit: RunUnit }[] = [
  { measure: 'sales_per_store_per_day', unit: 'SAR' },
  { measure: 'units_per_store_per_day', unit: 'decimal' },
  { measure: 'invoices_per_store_per_day', unit: 'decimal' },
  { measure: 'discount_per_store_per_day', unit: 'SAR' },
  { measure: 'discount_depth', unit: 'share' },
  { measure: 'discount_per_invoice', unit: 'SAR' },
]

/** "All measures" (4442 (7)): the rest of 4440's list, read off each column's summary. Values only: the server writes
 * changes for the six headline measures, and the page divides nothing. */
export const MORE: readonly { key: string; unit: RunUnit; of: (s: PromotionSummary, c: PromotionRunColumn) => number | null | undefined }[] = [
  { key: 'customers', unit: 'count', of: (s) => s.customers },
  { key: 'knownCustomerShare', unit: 'share', of: (s) => s.knownCustomerShare },
  { key: 'averageInvoiceWith', unit: 'SAR', of: (s) => s.basket?.averageInvoiceWith },
  { key: 'averageInvoiceWithout', unit: 'SAR', of: (s) => s.basket?.averageInvoiceWithout },
  { key: 'unitsPerInvoiceWith', unit: 'decimal', of: (s) => s.basket?.unitsPerInvoiceWith },
  { key: 'unitsPerInvoiceWithout', unit: 'decimal', of: (s) => s.basket?.unitsPerInvoiceWithout },
  { key: 'discountPerUnit', unit: 'SAR', of: (s) => s.discountPerUnit },
  { key: 'stores', unit: 'count', of: (s) => s.stores },
  { key: 'daysRun', unit: 'count', of: (_s, c) => c.daysRun },
  { key: 'salesPerDay', unit: 'SAR', of: (s) => s.salesPerDay },
  { key: 'unitsPerDay', unit: 'decimal', of: (s) => s.unitsPerDay },
  { key: 'invoicesPerDay', unit: 'decimal', of: (s) => s.invoicesPerDay },
  { key: 'discountPerDay', unit: 'SAR', of: (s) => s.discountPerDay },
  { key: 'salesValue', unit: 'SAR', of: (s) => s.salesValue },
  { key: 'discount', unit: 'SAR', of: (s) => s.discount },
  { key: 'invoices', unit: 'count', of: (s) => s.invoices },
]

/** The bonus buys lined up (4442 (8)): one row per first-column bonus buy with each later column's match, then each
 * later column's bonus buys not placed beside a head on rows of their own — pairing is never forced, and none is dropped
 * (the server pairs one to one; a second one lined up with the same head still gets its own row). */
export function lineUpRows(columns: readonly PromotionRunColumn[]): (PromotionRunBonusBuy | null)[][] {
  if (columns.length === 0) return []
  const placed = new Set<PromotionRunBonusBuy>()
  const rows: (PromotionRunBonusBuy | null)[][] = columns[0].bonusBuys.map((head) => [
    head,
    ...columns.slice(1).map((c) => {
      const match = c.bonusBuys.find((b) => b.linedUpWith === head.code) ?? null
      if (match) placed.add(match)
      return match
    }),
  ])
  columns.slice(1).forEach((c, k) => {
    for (const b of c.bonusBuys.filter((x) => !placed.has(x))) rows.push(columns.map((_, i) => (i === k + 1 ? b : null)))
  })
  return rows
}

/** The bonus buys are lined up when any run has more than one (a promotion number). */
export const linesUp = (columns: readonly PromotionRunColumn[]): boolean => columns.some((c) => c.bonusBuys.length > 1)

/** The run-day chart's metric (4442 (9)): sales per store, switchable to discount or invoices. */
export type RunMetric = 'sales' | 'discount' | 'invoices'
export const RUN_METRICS: readonly RunMetric[] = ['sales', 'discount', 'invoices']

/** The run-day chart: one row per run day (1, 2, 3 …), one value per column (`c0` … `c3`; a shorter run's line ends),
 * and a mark on each day a column's calendar events fall on. */
export function runDayChart(columns: readonly PromotionRunColumn[], metric: RunMetric, lang: 'en' | 'ar') {
  const days = Math.max(0, ...columns.map((c) => c.runDays.length))
  const rows = Array.from({ length: days }, (_, d) => {
    const values: Record<string, number | null> = {}
    columns.forEach((c, i) => {
      const day = c.runDays[d]
      values[`c${i}`] = !day ? null : metric === 'sales' ? day.salesPerStore : metric === 'discount' ? day.discount : day.invoices
    })
    return { x: String(d + 1), label: String(d + 1), values, slot: null }
  })
  const marks = columns.flatMap((c, i) =>
    c.runDays
      .filter((day) => day.events.length > 0)
      .map((day) => ({
        x: String(day.runDay),
        series: `c${i}`,
        run: c.subject.key,
        day: day.runDay,
        label: day.events.map((key) => eventName(c, key, lang)).join(lang === 'ar' ? '، ' : ', '),
      })),
  )
  return { rows, marks }
}

const eventName = (c: PromotionRunColumn, key: string, lang: 'en' | 'ar'): string => {
  const e = (c.events ?? []).find((x) => x.key === key)
  return e ? (lang === 'ar' ? e.ar : e.en) : key
}

/**
 * The category profile's typed answer as tables (oms 949; 1017 reads the shipped BO 4178 `CommandCenterCategoryProfile`).
 * The server sends figures, not tables or words: this lays each part out as a `TableView` (`./profile-table`) in the
 * server's section order, with the page's own words for titles, column labels and class / direction names. It
 * formats; it computes no figure.
 *
 * `selling` is two tables (the pharmacies, then the regions); `not-available` is one section per missing part, each with
 * the server's reason. `cluster-fit` and `availability` are drawn by 1016's own sections (`./ClusterFit`), and
 * `price-index` by 1046's (`./PriceIndexSection`) and `shoppers` by 1059's (`./ShoppersCard`); they are only placed here.
 */
import type { CcCategoryLine, CcCategoryProfile, CcSellingLine, CcTarget } from '@/core/models/command-center'
import { formatRange, fsi } from '@/core/util/bidi'
import { cellText, type ColumnView, type RowView, type TableView } from './profile-table'
import type { CcT } from './lang'

/** A section to draw in order: a table, or a 1016 cluster-fit part the page draws itself. */
export type CategoryPart = { kind: 'table'; table: TableView } | { kind: 'cluster-fit' } | { kind: 'availability' } | { kind: 'price-index' } | { kind: 'shoppers' }

type Raw = Record<string, string | number | boolean | null | undefined>

const tableOf = (t: CcT) => (
  key: string,
  title: string,
  columns: ColumnView[],
  rows: Raw[],
  { note = '', targets }: { note?: string; targets?: (row: Raw, i: number) => Record<string, CcTarget> | undefined } = {},
): TableView => ({
  key,
  title,
  state: 'ok',
  note,
  columns,
  rows: rows.map((row, i): RowView => {
    const cells = Object.fromEntries(columns.map((c) => [c.key, cellText(row[c.key] as never, c.unit, t)]))
    const linked = targets?.(row, i)
    return linked ? { cells, targets: linked } : { cells }
  }),
  moneyInclVat: columns.some((c) => c.unit === 'sar'),
  wide: false,
})

const notYet = (key: string, title: string, reason: string): TableView => ({ key, title, state: 'not-available-yet', note: reason, columns: [], rows: [], moneyInclVat: false, wide: false })

const words = (t: CcT) => (key: string, options?: Record<string, unknown>) => t(`categoryProfile.${key}`, options ?? {})

/** The name a category line goes by: its second level when it has one, else its top level. */
const lineName = (line: CcCategoryLine): string => line.classB || line.category

/** A category line opens its own profile, at its level (narrowed as the page is). */
const lineTarget = (line: CcCategoryLine): CcTarget =>
  line.classB ? { kind: 'category', level: 'second', code: line.category, classB: line.classB } : { kind: 'category', level: 'top', code: line.category }

export function categoryParts(profile: CcCategoryProfile, t: CcT): CategoryPart[] {
  const w = words(t)
  const table = tableOf(t)
  const col = (key: string, unit: string, label = w(`column.${key}`)): ColumnView => ({ key, label, unit })
  const lineColumns = [col('name', 'text'), col('salesValue', 'sar'), col('units', 'number'), col('share', 'share'), col('growth', 'share')]
  const lineRows = (lines: readonly CcCategoryLine[]): Raw[] => lines.map((l) => ({ ...l, name: lineName(l) }))
  const lineTargets = (lines: readonly CcCategoryLine[]) => (_: Raw, i: number) => (lines[i].isThis ? undefined : { name: lineTarget(lines[i]) })
  const sellingRows = (lines: readonly CcSellingLine[], region: boolean): Raw[] =>
    lines.map((l) => ({
      ...l,
      key: region ? t(`regions.name.${l.key}`, { defaultValue: l.key }) : l.key,
      region: t(`regions.name.${l.region}`, { defaultValue: l.region }),
      direction: w(`direction.${l.direction}`, { defaultValue: l.direction }),
    }))
  const sellingColumns = (region: boolean) => [
    col('key', 'text', w(region ? 'column.region' : 'column.pharmacy')),
    ...(region ? [] : [col('peerGroup', 'text'), col('region', 'text')]),
    col('categorySales', 'sar'),
    col('share', 'share'),
    col('peerMedian', 'share'),
    col('difference', 'points'),
    col('direction', 'text'),
    col('rank', 'count'),
  ]

  const parts: CategoryPart[] = []
  for (const key of profile.sections) {
    switch (key) {
      case 'sales': {
        const { sales } = profile
        parts.push({
          kind: 'table',
          table: table('sales', w('section.sales'), lineColumns, lineRows(sales.beside), {
            // bidi.md: each range is one string, isolated once.
            note: w('salesNote', {
              range: fsi(formatRange(sales.growthFrom, sales.growthTo)),
              previousRange: fsi(formatRange(sales.growthPreviousFrom, sales.growthPreviousTo)),
            }),
            targets: lineTargets(sales.beside),
          }),
        })
        break
      }
      case 'second-level':
        parts.push({
          kind: 'table',
          table: table('second-level', w('section.second-level'), lineColumns, lineRows(profile.secondLevel), { targets: lineTargets(profile.secondLevel) }),
        })
        break
      case 'product-health': {
        const health = profile.productHealth
        parts.push({
          kind: 'table',
          table: !health.available
            ? notYet('product-health', w('section.product-health'), health.reason)
            : table(
                'product-health',
                w('section.product-health'),
                [col('class', 'text'), col('pharmacyProducts', 'count'), col('stockValue', 'sar-ex-vat')],
                health.classes.map((c) => ({ ...c, class: w(`class.${c.class}`, { defaultValue: c.class }) })),
                { note: w('healthNote', { night: fsi(health.snapshot) }) },
              ),
        })
        break
      }
      case 'promotion':
        parts.push({
          kind: 'table',
          table: table(
            'promotion',
            w('section.promotion'),
            [col('promotedSalesValue', 'sar'), col('promotedShare', 'share'), col('discountValue', 'sar-ex-vat'), col('promotionDiscountValue', 'sar-ex-vat')],
            [profile.promotion as unknown as Raw],
          ),
        })
        break
      case 'selling':
        parts.push({
          kind: 'table',
          table: table('selling', w('section.selling'), sellingColumns(false), sellingRows(profile.selling.pharmacies, false), {
            targets: (_, i) => ({ key: { kind: 'store', storeCode: profile.selling.pharmacies[i].key } }),
          }),
        })
        parts.push({ kind: 'table', table: table('selling-regions', w('section.selling-regions'), sellingColumns(true), sellingRows(profile.selling.regions, true)) })
        break
      case 'cluster-fit':
      case 'availability':
        parts.push({ kind: key })
        break
      case 'price-index':
        // 1046 (BO 4774): drawn by its own section (`./PriceIndexSection`); only when the server sent its block.
        if (profile.priceIndex) parts.push({ kind: 'price-index' })
        break
      case 'shoppers':
        // oms 1059 (BO 4958): drawn by its own card (`./ShoppersCard`); only when the server sent its block.
        if (profile.shoppers) parts.push({ kind: 'shoppers' })
        break
      case 'not-available':
        // The server's reasons are English only (a BackOffice follow-up): shown as sent, under the page's own title.
        for (const missing of profile.notAvailable) parts.push({ kind: 'table', table: notYet(missing.section, w(`section.${missing.section}`, { defaultValue: missing.section }), missing.reason) })
        break
    }
  }
  return parts
}

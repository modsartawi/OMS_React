/**
 * A profile section as the page draws it (oms 948, 949; 1017 reads the shipped shapes). Both profiles render through one
 * component (`./ProfileSection`) from this view:
 *
 * - the store profile's sections ARE tables on the wire (BO 4177 `CommandCenterStoreProfileSection`: a title and note
 *   `{ en, ar }`, columns with a unit, rows of raw values) — `storeSectionView` picks the page language and formats by
 *   unit;
 * - the category profile is a typed answer (BO 4178) — `./category-view` lays its parts out as the same tables.
 *
 * It formats and labels; it computes no figure.
 */
import type { AnalyticsLabel } from '@/core/models/analytics'
import type { CcCellValue, CcLang, CcProfileSection, CcTarget } from '@/core/models/command-center'
import { saysIn } from '@/core/rules/sentence'
import { fvProfileHref } from '@/core/field-visits/routes'
import { srProfileLinks } from '@/core/special-requests/lists'
import { count, fixed, percent, points } from './format'
import type { CcT } from './lang'

/** A section's reading: filled, never fillable yet (phase 1), or failed this morning (1016's cluster-fit range). */
export type SectionState = 'ok' | 'not-available-yet' | 'not-available'

export interface ColumnView {
  key: string
  label: string
  unit: string
}

export interface RowView {
  cells: Record<string, string>
  /** A cell that links (a pharmacy, a category), by column key. */
  targets?: Record<string, CcTarget>
}

export interface TableView {
  key: string
  title: string
  state: SectionState
  /** What the section is read on, or why it is not available. */
  note: string
  /** Not available this morning: the last good day, when the note does not say it. */
  lastGood?: string
  columns: ColumnView[]
  rows: RowView[]
  /** The product list: the index of the first row past the 80% of sales. */
  cut80?: number
  /** A money column includes VAT: the page says so under the table. */
  moneyInclVat: boolean
  /** oms 1065: the stock at cost beside the sales including VAT (stock by category): the page says both. */
  moneyStockAtCostSalesInclVat?: boolean
  /** oms 1065: a long or many-columned table spans both columns of the page's grid. */
  wide: boolean
}

/**
 * Figures line up at the end; words and codes at the start. The store profile's units are the server's (`CC_UNITS`); the
 * category view adds `points`, a difference of two shares.
 */
export const isFigure = (unit: string): boolean => unit !== 'text' && unit !== 'flag'

/**
 * oms 1065 (BO spec 4980): the columns that are a change — against last year, or against the peers — read signed
 * (`+12.3%`, `+750`); a level never does. A difference of two shares (`growthDifference`, the server's "(points)"
 * column; a mix's or stock-by-category's share `difference`) is percentage points, signed.
 */
const SIGNED_COLUMNS = new Set(['change', 'changeValue', 'changeShare', 'growth', 'peerMedianGrowth'])
const POINTS_COLUMNS = new Set(['growthDifference', 'difference'])

/** The overstock line (BO `OverstockDays`): cover days just over it keep a decimal, rounded up, so they never read 180. */
const OVERSTOCK_DAYS = 180

/** oms 1065: the server sends a distance in km to two decimals and cover days to one, as plain numbers (their labels
 * name the unit); the page shows the km to one decimal and the days whole — below 181 to one decimal, rounded up. */
const DECIMALS_OF_COLUMN = new Map<string, (value: number) => string>([
  ['distance', (value) => fixed(value, 1)],
  ['coverDays', (value) => (value < OVERSTOCK_DAYS + 1 && !Number.isInteger(value) ? fixed(Math.ceil(value * 10 - 1e-9) / 10, 1) : fixed(value, 0))],
])

/** A figure's text that rounded to zero from below ("-0.0", "-0.00") reads as zero, without the minus. */
const unsignedZero = (text: string): string => text.replace(/^-(?=0(\.0+)?$)/, '')

/** A positive figure with its `+`, unless it already carries one; zero (however rounded) and negatives as they are. */
const signed = (value: number, text: string): string => {
  const plain = unsignedZero(text)
  return value > 0 && plain !== '' && !plain.startsWith('+') && !/^0(\.0+)?$/.test(plain) ? `+${plain}` : plain
}

/** A raw cell as text, by its column (`column` names a change, km or days) and unit. Money is in the column's own words
 * (its label names SAR and VAT, or the item-master cost). */
export function cellText(value: CcCellValue | undefined, unit: string, t: CcT, column = ''): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? '✓' : ''
  if (typeof value === 'string') return value
  if (POINTS_COLUMNS.has(column)) return points(value, t)
  const decimals = DECIMALS_OF_COLUMN.get(column)
  if (decimals) return decimals(value)
  if (SIGNED_COLUMNS.has(column)) {
    if (unit === 'share') return t('format.percent', { value: signed(value, fixed(value * 100, 1)) })
    // points() signs its own figure: one sign, never "++".
    if (unit === 'points') return points(value, t)
    return signed(value, cellText(value, unit, t))
  }
  switch (unit) {
    case 'share':
      return percent(value, t)
    case 'points':
      return points(value, t)
    case 'count':
      return count(value)
    case 'sar':
    case 'sar-ex-vat':
      return fixed(value, Math.abs(value) < 1000 && !Number.isInteger(value) ? 2 : 0)
    default:
      return Number.isInteger(value) ? count(value) : fixed(value, 2)
  }
}

const label = (l: AnalyticsLabel | null | undefined, lang: CcLang): string => saysIn(l, lang)

/** The server's section state as the page reads it; a not-available section without a state is "not available yet". */
const stateOf = (section: CcProfileSection): SectionState =>
  section.state === 'not-available' ? 'not-available' : section.state === 'not-yet' || section.notAvailable ? 'not-available-yet' : 'ok'

/** The sections whose `category` column names a top-level category the page can open (oms 1065: and spec 4980's). */
const CATEGORY_LINKED = new Set(['category-mix', 'products', 'movers', 'dead-stock', 'overstock', 'empty-shelf', 'stock-by-category'])

/** oms 1065: the long or many-columned sections, drawn across the page's whole grid. */
const WIDE_SECTIONS = new Set(['products', 'movers', 'town', 'dead-stock', 'overstock', 'empty-shelf'])

/** oms 1065: the stock sections' money is at item-master cost (their labels say so), not sales including VAT. */
const AT_COST_SECTIONS = new Set(['stock', 'dead-stock', 'overstock', 'stock-by-category'])

/** oms 1065: the at-cost sections that also carry sales including VAT: their line names both bases. */
const AT_COST_BESIDE_SALES_SECTIONS = new Set(['stock-by-category'])

/** oms 1065: our pharmacies in the same city (BO 4983); a pharmacy opens its store profile. */
const TOWN_SECTION = 'town'

/** The store profile's cluster alerts (BO 4763, `CommandCenterStoreProfileSections.ClusterAlerts`). */
const CLUSTER_ALERTS_SECTION = 'cluster-alerts'

/** The store profile's special requests (BO 4787, `CommandCenterStoreProfileSections.SpecialRequests`). */
const SPECIAL_REQUESTS_SECTION = 'special-requests'

/** Which special-request lists the reader may open (`SpecialRequests:03` all requests, `:01` the store's page). */
export interface SrReader {
  viewAll: boolean
  raise: boolean
}

/** The store profile's field visits (BO 4972, `CommandCenterStoreProfileSections.FieldVisits`). */
const FIELD_VISITS_SECTION = 'field-visits'

/** Whether the reader may open a pharmacy's field visits page (`FieldVisits:03`, oms 1062). */
export interface FvReader {
  fieldVisits: boolean
}

/** The expected date's statuses the Items owed section carries (BackOffice 4723, `DpExpectedStates`). */
const EXPECTED_STATUSES = new Set(['Expected', 'NoDeliveryExpected', 'NotCovered'])

/**
 * oms 1021: the Items owed section's `expectedStatus` is a code; the page says it in words (a forecast, never a promise).
 * Undefined for any other cell, which reads as the server sent it.
 */
function owedExpected(section: string, column: string, value: CcCellValue | undefined, t: CcT): string | undefined {
  if (section !== 'owed' || column !== 'expectedStatus' || typeof value !== 'string') return undefined
  return EXPECTED_STATUSES.has(value) ? t(`storeProfile.expected.${value}`) : value
}

/**
 * One store-profile section in `lang`. A column `xAr` is the Arabic twin of the column `x` (a label, a sentence, a
 * colour): one column, read from the twin in Arabic. The `inTop80` flag draws the 80% cut. A category cell opens its
 * category profile (`scope` the narrowing a link takes).
 */
export function storeSectionView(section: CcProfileSection, lang: CcLang, t: CcT, srReader?: SrReader, fvReader?: FvReader, profiledStore?: string): TableView {
  const keys = new Set(section.columns.map((c) => c.key))
  const twin = (key: string) => (lang === 'ar' && keys.has(`${key}Ar`) ? `${key}Ar` : key)
  const columns = section.columns.filter((c) => !(c.key.endsWith('Ar') && keys.has(c.key.slice(0, -2))))
  const rows = section.rows.map((row): RowView => {
    const cells = Object.fromEntries(
      columns.map((c) => [c.key, owedExpected(section.key, c.key, row[c.key], t) ?? cellText(row[twin(c.key)], c.unit, t, c.key)]),
    )
    const category = row.category
    // oms 1048: the two counts open the list that shows the same requests (the same store and state), for a reader who
    // may open it; otherwise they stand alone.
    if (section.key === SPECIAL_REQUESTS_SECTION) {
      const links = srProfileLinks(typeof row.store === 'string' ? row.store : '', srReader ?? { viewAll: false, raise: false }, lang)
      const targets: Record<string, CcTarget> = {}
      if (links.waiting) targets.waitingForStore = { kind: 'link', href: links.waiting }
      if (links.arrived) targets.arrivedNotCollected = { kind: 'link', href: links.arrived }
      return Object.keys(targets).length ? { cells, targets } : { cells }
    }
    // oms 1062: the open points and the last visit open the pharmacy's field visits page, for a reader of field visits.
    if (section.key === FIELD_VISITS_SECTION) {
      const href = fvProfileHref(typeof row.store === 'string' ? row.store : '', fvReader?.fieldVisits === true, lang)
      return href ? { cells, targets: { openPoints: { kind: 'link', href }, lastVisitDay: { kind: 'link', href } } } : { cells }
    }
    // oms 1043: a cluster alert's row opens the alert's page (`alertId`, BO 4763); its overdue flag is a word.
    if (section.key === CLUSTER_ALERTS_SECTION) {
      if (row.overdue === true && 'overdue' in cells) cells.overdue = t('clusterAlert.profile.overdue')
      const alertId = row.alertId
      return typeof alertId === 'string' && alertId ? { cells, targets: { category: { kind: 'cluster-alert', alertId } } } : { cells }
    }
    if (section.key === TOWN_SECTION) {
      const store = row.store
      // The profiled pharmacy's own row stays plain: it would open the page already open.
      return typeof store === 'string' && store && store !== profiledStore ? { cells, targets: { store: { kind: 'store', storeCode: store } } } : { cells }
    }
    return CATEGORY_LINKED.has(section.key) && typeof category === 'string' && category
      ? { cells, targets: { category: { kind: 'category', level: 'top', code: category } } }
      : { cells }
  })
  const top80 = section.rows.map((r) => r.inTop80)
  const cut = keys.has('inTop80') ? top80.findIndex((v, i) => v === false && top80[i - 1] === true) : -1
  return {
    key: section.key,
    title: label(section.title, lang),
    // The server names which "not available" it is (BO spec 4672 R9): this morning (a stale copy, a run that did not
    // finish; its last good day) or not yet (a section the warehouse cannot fill yet).
    state: stateOf(section),
    note: label(section.note, lang),
    ...(section.lastGood ? { lastGood: section.lastGood } : {}),
    columns: columns.map((c) => ({ key: c.key, label: label(c.label, lang), unit: c.unit })),
    rows,
    ...(cut > 0 ? { cut80: cut } : {}),
    moneyInclVat: !AT_COST_SECTIONS.has(section.key) && columns.some((c) => c.unit === 'sar'),
    ...(AT_COST_BESIDE_SALES_SECTIONS.has(section.key) && columns.some((c) => c.unit === 'sar') ? { moneyStockAtCostSalesInclVat: true } : {}),
    wide: WIDE_SECTIONS.has(section.key),
  }
}

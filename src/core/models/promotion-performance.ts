/**
 * The Promotion performance page's wire types (oms, BackOffice spec 4504, ticket 4509): the find box's answer
 * (`GET Analytics/Promotion/Search`, BO `PromotionSearchService`) and the reading (`POST Analytics/Promotion/Read`, BO
 * `PromotionReadingService`). Only the fields this page reads; the uplift, runs, coupon and bank blocks join with their
 * tickets.
 */

import type { PromotionBuyers } from './shoppers'

/** What a promotion is read as: the bonus buy itself, or its promotion number (4447 decision 4, "Read as"). */
export type PromotionScope = 'this' | 'promotion_number'

/** One promotion the find box found, in the reading request's terms. */
export interface PromotionFound {
  /** The master kind (`bonus_buy`; coupon, bank and web kinds join with 4514/4515). */
  kind: string
  scope: PromotionScope
  /** The bonus buy's code, or the promotion number. */
  key: string
  name: string
  /** The promotion number a bonus buy belongs to (empty when none); the number itself for a number. */
  promotionNumber: string
  /** `YYYY-MM-DD`; a number's are its first start and last end. */
  validFrom: string
  validTo: string
  running: boolean
  bonusBuys: number
  type: string
  typeEn: string
  typeAr: string
  ruleLabelEn: string
  ruleLabelAr: string
  /** `exact`, `startsWith`, `contains`, or `listed` (the running and recent list). */
  match: string
  /** 4514: a coupon code typed in the box: its campaign opens with this code expanded (Codes drill-down, 4516). */
  code?: string | null
  /** 4516: a bank card campaign's bank and channels (`store` | `online` | `both`); null for any other kind. */
  bank?: string | null
  channels?: string | null
}

export interface PromotionSearchResult {
  text: string
  matches: PromotionFound[]
  more: boolean
}

/** The readings the page asks for (BO `PromotionReadings`). */
export type PromotionReadingName = 'summary' | 'uplift' | 'runs'

/** The uplift's baselines (BO `PromotionBaselines`, 4441 (4)); absent = `days_before`. */
export type PromotionBaseline = 'days_before' | 'last_year' | 'month_before' | 'custom'

/** How long each run is read in the runs reading (BO `PromotionRunLengths`, 4442 (5)). */
export type PromotionRunLength = 'first_n_days' | 'whole'

/** One run put beside the subject (BO `PromotionRunPick`, ticket 4512): any kind, with its days when known. */
export interface PromotionRunPick {
  kind: string
  key: string
  scope: PromotionScope
  /** `YYYY-MM-DD`, both or neither (absent: the run's first to last sale day). */
  from?: string
  to?: string
}

/** The reading request (BO `PromotionReadingRequest`). */
export interface PromotionReadingRequest {
  kind: string
  key: string
  scope: PromotionScope
  reading?: PromotionReadingName
  from: string
  to: string
  /** The runs reading (4512/4513): at most 3 picks, in the order picked. */
  against?: PromotionRunPick[]
  /** Absent: first N days while any run is still going, else whole. */
  length?: PromotionRunLength
  /** The uplift reading (4510/4511): absent = the days just before. */
  baseline?: PromotionBaseline
  /** A custom baseline's first and last day, `YYYY-MM-DD`. */
  baselineFrom?: string
  baselineTo?: string
  /** 4514/4516: a coupon's single code, opened inside its campaign (the Codes drill-down expands it). */
  code?: string
  /** 4517: the drill-down read beside the reading; absent = none. */
  breakdown?: PromotionBreakdownBy
}

/** What a drill-down is read by (BO `PromotionBreakdowns`, 4517): the bonus buys only under a promotion number. */
export type PromotionBreakdownBy = 'store' | 'region' | 'channel' | 'item' | 'day' | 'bonus_buy'

/** One drill-down row (BO `PromotionBreakdownRow`): net of returns like the headline, per day over every day run. */
export interface PromotionBreakdownRow {
  key: string
  name: string
  region: string
  type: string
  salesValue: number
  units: number
  discount: number
  invoices: number
  salesPerDay: number
  discountPerDay: number
  invoicesPerDay: number
  discountDepth: number | null
  share: number | null
  /** An item's `no_sales_before` (on the uplift reading) or `did_not_move`; empty otherwise. */
  status: '' | 'no_sales_before' | 'did_not_move'
}

export interface PromotionBreakdown {
  by: PromotionBreakdownBy
  rows: PromotionBreakdownRow[]
}

export interface PromotionTypeShare {
  type: string
  en: string
  ar: string
  salesValue: number
  share: number
}

/** The header (4507 type, rule, measured band; 4509 the master's name, number and dates). */
export interface PromotionHeader {
  type: string | null
  typeEn: string | null
  typeAr: string | null
  ruleLabelEn: string | null
  ruleLabelAr: string | null
  depthBand: string | null
  types: PromotionTypeShare[]
  name: string
  promotionNumber: string
  bonusBuys: number
  validFrom: string
  validTo: string
  running: boolean
  dayOfRun: number
  daysTotal: number
  /** Null until the covered-item list lands (4510). */
  coveredItems: number | null
}

export interface PromotionSummary {
  salesValue: number
  units: number
  discount: number
  invoices: number
  stores: number
  discountDepth: number | null
  discountPerInvoice: number | null
  salesPerDay: number
  salesPerStorePerDay: number | null
  unitsPerDay: number
  unitsPerStorePerDay: number | null
  discountPerDay: number
  discountPerStorePerDay: number | null
  invoicesPerDay: number
  invoicesPerStorePerDay: number | null
  /** The rest of 4440's list ("All measures", 4513); optional so the summary-only fixtures stay short. */
  customers?: number
  knownCustomerShare?: number | null
  discountPerUnit?: number | null
  basket?: PromotionBasket
  /** 4517 (customers and invoices): members' invoices, and what came back (BO `PromotionReturned`). */
  invoicesWithKnownCustomer?: number
  returned?: { salesValue: number; units: number; discount: number }
}

/** The basket with and without the promotion (BO `PromotionBasket`). */
export interface PromotionBasket {
  averageInvoiceWith: number | null
  unitsPerInvoiceWith: number | null
  averageInvoiceWithout: number | null
  unitsPerInvoiceWithout: number | null
}

export interface PromotionNote {
  key: string
  en: string
  ar: string
}

export interface PromotionReading {
  subject: { kind: string; key: string; scope: PromotionScope }
  reading: string
  from: string
  to: string
  daysRun: number
  header: PromotionHeader
  summary: PromotionSummary
  notes: PromotionNote[]
  /** The runs block, on the runs reading only (BO 4512). */
  runs?: PromotionRuns | null
  /** The uplift block, on the uplift reading only (BO 4510/4511). */
  uplift?: PromotionUplift | null
  /** 4517: the drill-down the request named. */
  breakdown?: PromotionBreakdown | null
  /** The coupon block, on a coupon campaign only (BO 4514 `PromotionCouponBlock`). */
  coupon?: PromotionCouponBlock | null
  /** Why this subject gets no uplift reading (BO 4514: a coupon's); null when the uplift reading answers it. */
  noUplift?: PromotionNote | null
  /** BackOffice spec 4922 (ticket 4931): the latest verdict a person gave on this promotion; left out when none was given or
   * the business decisions' promotion verdict is switched off on the server. */
  verdict?: PromotionPersonVerdict | null
  /** BackOffice spec 4952 (tickets 4956/4957): who the promotion brought in and who came back; left out when the server's
   * `Analytics:Shoppers` is off. */
  buyers?: PromotionBuyers | null
}

/** A person's verdict on a promotion (BO `PromotionVerdictCodes`). */
export type PromotionVerdictCode = 'keep' | 'drop' | 'review'

/** BO `PromotionVerdictFigures` (ticket 4931): the figures a verdict was given against, frozen when it was given. */
export interface PromotionVerdictFigures {
  reading: string
  from: string
  to: string
  daysRun: number
  name: string
  salesValue: number
  units: number
  discount: number
  invoices: number
  stores: number
  salesPerDay: number
  discountPerDay: number
  discountDepth: number | null
  baseline: string
  baselineFrom: string
  baselineTo: string
  extraSalesPerDay: number | null
  upliftDiscountPerDay: number | null
  change: number | null
  computedVerdict: string
  computedVerdictEn: string
  computedVerdictAr: string
}

/** BO `PromotionPersonVerdict` (ticket 4931): one person's keep, drop or review, a record only - it changes no promotion. */
export interface PromotionPersonVerdict {
  verdictId: string
  subject: { kind: string; key: string; scope: PromotionScope }
  verdict: PromotionVerdictCode
  verdictEn: string
  verdictAr: string
  reason: string
  reasonEn: string
  reasonAr: string
  /** FIGURES_WRONG, BUSINESS_KNOWS_BETTER, TIMING, OTHER. */
  family: string
  note: string
  givenBy: string
  /** Null when the id names nobody known. */
  givenByName: string | null
  /** Local time, `yyyy-MM-dd HH:mm:ss`. */
  givenAt: string
  /** The promotion's latest verdict. */
  current: boolean
  figures: PromotionVerdictFigures
}

/** BO `BdReasonView` (ticket 4931): one reason of the verdict picker. */
export interface PromotionVerdictReason {
  code: string
  family: string
  nameEn: string
  nameAr: string
  /** Only OTHER needs a note. */
  needsNote: boolean
}

/** BO `PromotionVerdictBody` (ticket 4931): the promotion as the page reads it, and the verdict, reason and note. */
export interface PromotionVerdictBody {
  kind: string
  key: string
  scope: PromotionScope
  from: string
  to: string
  baseline?: PromotionBaseline
  baselineFrom?: string
  baselineTo?: string
  verdict: PromotionVerdictCode
  reason: string
  note: string
}

/** A coupon campaign's shape (BO `PromotionCouponShapes`). */
export type PromotionCouponShape = 'code_list' | 'shared_code' | 'no_codes' | 'campaign_only'

/** A named count of the coupon block: a refused try's reason, or one of the five mismatch lines. */
export interface PromotionCouponCount {
  key: string
  en: string
  ar: string
  count: number
}

/** The coupon block (BO `PromotionCouponBlock`, 4444): the ledger counts the redemptions, the receipt carries the money
 * (the summary). A shared code has no codes used and no rate (null); a cap only when it has one. */
export interface PromotionCouponBlock {
  template: string
  name: string
  material: string
  shape: PromotionCouponShape
  codesIssued: number | null
  codesUsed: number | null
  redemptionRate: number | null
  netRedemptions: number
  redemptions: number
  refunds: number
  cap: number | null
  usesToDate: number | null
  capUsedShare: number | null
  refusedTries: PromotionCouponCount[]
  refusedTriesTotal: number
  /** Always the five named lines, in the server's order. */
  mismatches: PromotionCouponCount[]
  online: { channel: string; invoices: number; discount: number }[]
  /** The code asked for, expanded; null when none was. */
  code: { code: string; netRedemptions: number; refusedTries: number } | null
}

/** One period of the uplift: the counted items' sales in the like-for-like stores (BO `PromotionUpliftPeriod`). */
export interface PromotionUpliftPeriod {
  days: number
  sales: number
  units: number
  salesPerDay: number
  unitsPerDay: number
}

/** A baseline the picker offers (BO `PromotionBaselineOption`, 4511): unavailable = before the item sales history. */
export interface PromotionBaselineOption {
  baseline: PromotionBaseline
  from: string
  to: string
  available: boolean
}

/** The thresholds the verdict was judged by (BO `PromotionUpliftRules`, the one config). */
export interface PromotionUpliftRules {
  strongAt: number
  paidForItselfAt: number
  minimumDays: number
  minimumInvoices: number
}

/** The uplift block (BO `PromotionUplift`, 4441). Money VAT-inclusive SAR; a change is a fraction. */
export interface PromotionUplift {
  offered: boolean
  baseline: PromotionBaseline
  baselineFrom: string
  baselineTo: string
  baselineAvailable: boolean
  toDate: boolean
  during: PromotionUpliftPeriod
  before: PromotionUpliftPeriod
  extraSalesPerDay: number
  extraUnitsPerDay: number
  change: number | null
  discountPerDay: number
  discountPerExtraRiyal: number | null
  /** `strong | paid_for_itself | weak | no_lift | too_little`, in both languages; null when nothing is judged. */
  verdict: PromotionNote | null
  stores: { covered: number; likeForLike: number; dropped: number; droppedShare: number | null }
  itemsApart: { item: string; sales: number; units: number }[]
  itemsCounted: number
  otherPromotions: { bonusBuy: string; sales: number; share: number | null }[]
  calendar: { country: string; event: string; nameEn: string; nameAr: string; duringDays: number; baselineDays: number; differs: boolean }[]
  market: { storeChange: number | null; categoryChange: number | null; categories: string[]; aboveStoreTrend: number | null }
  historyStart: string
  rules: PromotionUpliftRules | null
  options: PromotionBaselineOption[]
  days: { date: string; sales: number; units: number }[]
}

/** An earlier run the server suggests (BO `PromotionRunSuggestion`, 4442 (1)): ranked, at most 10, each with its reason. */
export interface PromotionRunSuggestion {
  kind: string
  key: string
  scope: PromotionScope
  name: string
  from: string
  to: string
  reason: PromotionNote
  itemsShared: number
}

/** The six headline measures (BO `PromotionRunMeasures`). */
export type PromotionRunMeasure =
  | 'sales_per_store_per_day'
  | 'units_per_store_per_day'
  | 'invoices_per_store_per_day'
  | 'discount_per_store_per_day'
  | 'discount_depth'
  | 'discount_per_invoice'

export interface PromotionRunChange {
  measure: PromotionRunMeasure
  value: number | null
  /** Against the first column; null for the first, for "too little to judge" and when either is missing. */
  change: number | null
  changeShare: number | null
}

export interface PromotionRunBonusBuy {
  code: string
  name: string
  salesValue: number
  units: number
  discount: number
  invoices: number
  stores: number
  items: number
  /** The first column's bonus buy it is lined up with; null when nothing matches (never forced). */
  linedUpWith: string | null
  linedUpBy: 'name' | 'items' | null
}

export interface PromotionRunDay {
  runDay: number
  date: string
  salesPerStore: number | null
  discount: number
  invoices: number
  /** Calendar event keys; their names are the column's `events`. */
  events: string[]
}

export interface PromotionRunEvent {
  key: string
  en: string
  ar: string
}

/** One run, as a column (BO `PromotionRunColumn`). */
export interface PromotionRunColumn {
  subject: { kind: string; key: string; scope: PromotionScope }
  name: string
  from: string
  to: string
  daysRun: number
  wholeDays: number
  running: boolean
  tooLittleToJudge: boolean
  summary: PromotionSummary
  changes: PromotionRunChange[]
  bonusBuys: PromotionRunBonusBuy[]
  runDays: PromotionRunDay[]
  /** The calendar events its days name, with both names (BO 4513). */
  events: PromotionRunEvent[]
}

/** The runs block (BO `PromotionRuns`). Its notes are the reading's. */
export interface PromotionRuns {
  length: PromotionRunLength
  firstDays: number | null
  suggestions: PromotionRunSuggestion[]
  columns: PromotionRunColumn[]
}

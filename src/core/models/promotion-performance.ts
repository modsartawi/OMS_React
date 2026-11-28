/**
 * The Promotion performance page's wire types (oms, BackOffice spec 4504, ticket 4509): the find box's answer
 * (`GET Analytics/Promotion/Search`, BO `PromotionSearchService`) and the reading (`POST Analytics/Promotion/Read`, BO
 * `PromotionReadingService`). Only the fields this page reads; the uplift, runs, coupon and bank blocks join with their
 * tickets.
 */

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
}

export interface PromotionSearchResult {
  text: string
  matches: PromotionFound[]
  more: boolean
}

/** The reading request (BO `PromotionReadingRequest`). */
export interface PromotionReadingRequest {
  kind: string
  key: string
  scope: PromotionScope
  reading?: 'summary'
  from: string
  to: string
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
}

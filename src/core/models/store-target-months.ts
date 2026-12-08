/**
 * Store targets' month (BackOffice spec 4974, tickets 4975-4977; web 1063): the wire shapes of SIS.Api's `StoreTargets/*`
 * doors, in the server's camelCase. `{month}` is `yyyy-MM`; stamps are the server's local wall-clock (`2026-12-05T10:30:00`).
 * Figures are `DECIMAL(18,3)`: the store's currency decides how many decimals are drawn (`@/core/money`).
 */

/** `GET StoreTargets/Access`. `canPublish` = Maintain AND the server's `StoreTargets:Publish` switch (off: compare only). */
export interface StMonthAccess {
  canMaintain: boolean
  canViewAll: boolean
  canPublish: boolean
}

/** A figure, text, the month key or a stamp: one column of the target table by name. */
export type StValues = Record<string, number | string | null>

export interface StDraftRow {
  rowNumber: number
  storeCode: string
  values: StValues
}

/** `GET|POST StoreTargets/{month}/Draft`. */
export interface StDraft {
  month: string
  fileName: string
  rowsLoaded: number
  loads: number
  loadedBy: string
  loadedTime: string
  rows: StDraftRow[]
}

/** One thing wrong with an uploaded file (STT-0xx) or a correction (STT-2xx): row 0 = the file / the header. */
export interface StProblem {
  code: string
  row: number
  column: string
  message: string
}

export interface StCompareLine {
  storeCode: string
  inDraft: boolean
  inTable: boolean
  inLastMonth: boolean
  untouched: boolean
  differs: boolean
  draft: Record<string, number>
  table: Record<string, number>
  lastMonth: Record<string, number>
  vsTable: Record<string, number>
  vsLastMonth: Record<string, number>
}

/** `GET StoreTargets/{month}/Compare`. */
export interface StCompare {
  month: string
  lastMonth: string
  columns: string[]
  tableColumns: string[]
  stores: StCompareLine[]
  total: StCompareLine
  afterPublish: Record<string, number>
}

export interface StWarning {
  code: string
  storeCode: string
  message: string
  accepted: boolean
  note: string
  acceptedBy: string
  acceptedTime: string | null
}

/** `GET StoreTargets/{month}/Checks` and the answer of `…/Checks/Accept`. */
export interface StChecks {
  month: string
  loads: number
  tolerance: number
  warnings: StWarning[]
  unaccepted: number
}

/** `POST StoreTargets/{month}/Checks/Accept`: no stores = every unaccepted warning of the check. */
export interface StAcceptBody {
  code: string
  stores: string[]
  note: string
}

/** `POST StoreTargets/{month}/Publish`. */
export interface StPublished {
  month: string
  batchId: string
  stores: number
  inserted: number
  updated: number
  signals: number
  publishedBy: string
  publishedTime: string
}

/** One version of a store's month (`FOUND` = the row the table held before the back office first wrote it). */
export interface StVersion {
  storeCode: string
  version: number
  kind: string
  batchId: string
  actionType: number
  writtenBy: string
  writtenTime: string
  values: StValues
}

export interface StFigureChange {
  column: string
  before: number
  after: number
}

export interface StCorrection {
  correctionId: string
  month: string
  storeCode: string
  area: string
  version: number
  beforeVersion: number
  reason: string
  reasonNameEn: string
  reasonNameAr: string
  note: string
  requestId: string
  warnings: string[]
  totalBefore: number
  totalAfter: number
  change: number
  superseded: boolean
  changes: StFigureChange[]
  correctedBy: string
  correctedTime: string
  signals: number
}

/** `GET StoreTargets/{month}/Stores/{store}`. */
export interface StStoreMonth {
  month: string
  storeCode: string
  area: string
  current: StValues
  versions: StVersion[]
  corrections: StCorrection[]
}

/** `POST StoreTargets/{month}/Corrections`. */
export interface StCorrectionBody {
  store: string
  figures: Record<string, number>
  reason: string
  note: string
  requestId?: string
  acceptWarnings: boolean
}

export interface StAreaCorrections {
  area: string
  change: number
  corrections: StCorrection[]
}

/** `GET StoreTargets/{month}/Corrections?area=`. */
export interface StCorrections {
  month: string
  change: number
  corrections: number
  areas: StAreaCorrections[]
}

/** `GET StoreTargets/{month}/Totals`. */
export interface StTotals {
  month: string
  stores: number
  published: number
  now: number
  change: number
  corrections: number
  storesCorrected: number
  tableTotal: number | null
}

/** `GET StoreTargets/{month}/Mine?store=`: what the tills hold for one of the reader's stores. */
export interface StMine {
  month: string
  storeCode: string
  hasTarget: boolean
  total: number | null
  payments: Record<string, number>
  categories: Record<string, number>
  amounts: Record<string, number>
  /** Not sent by BackOffice 4977 yet (open point): read when present, so a dinar store draws three decimals. */
  currency?: string
}

/** `GET StoreTargets/Columns`: the workbook's headings and whether this database's target table keeps each. */
export interface StColumns {
  headings: { name: string; kind: string; inTable: boolean }[]
  tableFound: boolean
}

/** The refusals the month's pages name (BackOffice R9: 4975 STT-0xx, 4976 STT-1xx, 4977 STT-2xx). */
export const ST_MONTH_REFUSALS = {
  publishOff: 'STT-110',
  unaccepted: 'STT-111',
  noDraft: 'STT-012',
  notPublished: 'STT-200',
  correctionUnaccepted: 'STT-206',
  notYourStore: 'STT-207',
  noChange: 'STT-209',
} as const

/** The draft's checks (`StoreTargetChecks`, warnings): worded by the page, the server's message beside. */
export const ST_CHECK_CODES = ['STT-101', 'STT-102', 'STT-103', 'STT-104', 'STT-105'] as const

/** The currency column of a draft / version row. */
export const ST_CURRENCY_COLUMN = 'DocumentCurrency'
export const ST_TOTAL_COLUMN = 'TSAmount'

/** The parts the checks add up (`StoreTargetChecks.PaymentColumns` / `CategoryColumns`). */
export const ST_PAYMENT_COLUMNS = ['CashAmount', 'InsuranceAmount', 'NupcoAmount'] as const
export const ST_CATEGORY_COLUMNS = [
  'CatBabyCareAmount',
  'CatBeautyCareAmount',
  'CatHWAmount',
  'CatPersonalCareAmount',
  'CatPharmaOTCAmount',
  'CatPharmaRxAmount',
] as const

/** The 28 figures (`StoreTargetColumns.Amounts`), in BusinessMonitor's order: each has its words in the locale. */
export const ST_AMOUNT_COLUMNS = [
  'TSAmount',
  'PlatinumAmount',
  'DiamondAmount',
  'GoldAmount',
  'SilverAmount',
  'BronzeAmount',
  'PearlAmount',
  'CapsuranceAmount',
  'CasuranceAmount',
  'CashAmount',
  'InsuranceAmount',
  'NupcoAmount',
  'HouseBrandAmount',
  'OwnBrandAmount',
  'TSAmountMan',
  'CasuranceAmountMan',
  'CashAmountMan',
  'InsuranceAmountMan',
  'NupcoAmountMan',
  'CatBabyCareAmount',
  'CatBeautyCareAmount',
  'CatHWAmount',
  'CatPersonalCareAmount',
  'CatPharmaOTCAmount',
  'CatPharmaRxAmount',
  'KPIAmount',
  'NupcoBorder',
  'TSSARAmount',
] as const

/** The correction note's width (`StoreTargetCorrection.Widths.Note`); the accept note's (`StoreTargetCheckAccept`). */
export const ST_CORRECTION_NOTE_MAX = 400
export const ST_ACCEPT_NOTE_MAX = 500

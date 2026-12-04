// Demand planning — why this quantity (BackOffice spec 4715, ticket 4726): SIS.Api's
// `GET DemandPlanning/Masters/Why?store=&item=&day=` (`DpWhyView`), behind `BackOfficeScreen[DemandPlanning, 03]`, 404 where
// `DemandPlanning:Masters` is off. Camel case of the server's classes, as it ships them.

/** The settings a rule sets (`DpRuleKinds.All`, in the server's order). */
export const RULE_KINDS = [
  'CoverDays',
  'MinCover',
  'LeadTime',
  'SafetyDays',
  'PackSize',
  'Rounding',
  'ZeroStockRounding',
  'HistoryDays',
  'HistoryDaysLastYear',
] as const
export type RuleKind = (typeof RULE_KINDS)[number]

/** Which stores a rule is for (`DpStoreScopes`), most specific first. */
export const STORE_SCOPES = ['store', 'cluster', 'warehouse', 'all'] as const

/** Which items a rule is for (`DpItemScopes`), most specific first. */
export const ITEM_SCOPES = ['item', 'category', 'supplier', 'all'] as const

/** Where a rule came from (`DpRuleOrigins`); only the import writes rules so far. */
export const RULE_ORIGINS = ['imported'] as const

/** `MRPRoundType`, by its number: the rounding to packs. */
export const ROUND_TYPES = ['None', 'Regular', 'Up', 'Down', 'Custom60', 'Custom80', 'ZeroUp'] as const

/** One row of `dbo.DpRule` (`DpRule`). */
export interface DpRule {
  ruleId: string
  kind: RuleKind | string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  /** The first day in force; `1900-01-01` = since always (an imported rule). */
  fromDate: string
  /** The last day in force, inclusive; `9999-12-31` = no end. */
  toDate: string
  value: number
  reason: string
  origin: string
  createdBy: string
  addedTime: string
  /** 0 = store and item … 15 = the company default (`DpRuleResolver.Rank`). */
  rank: number
}

/** A setting in force: the rule that won, or none (`rule` null, `value` null). */
export interface DpWhySetting {
  kind: RuleKind | string
  value: number | null
  rule: DpRule | null
}

/**
 * The last line calculated for the store and item (`DpLastLine`): the order history's inputs and quantity, the server run's
 * figures when a server run wrote it (`runId` not `''`), and how far it got (`outcome` `''` until the night judged it).
 * The server writes `0` / `''` for a part it has not got: those are absent, not zero.
 */
export interface DpLastLine {
  day: string
  orderNumber: string
  stock: number
  days: number
  soldQty: number
  averageSale: number
  safetyDays: number
  minCover: number
  coverDays: number
  leadTime: number
  packSize: number
  rounding: number
  quantity: number
  /** `''` when the desktop calculated the line. */
  runId: string
  warehouse: string
  reorderPoint: number
  fillUpLevel: number
  /** `Off` | `Shadow` | `On`, `''` before ticket 4721 or for a desktop line. */
  openOrderMode: string
  openOrderQty: number
  desktopQty: number
  reducedQty: number
  outcome: string
  reason: string
  sapDocument: string
  sapQty: number
  deliveryState: string
}

export interface DpWhyView {
  store: string
  item: string
  day: string
  category: string
  supplier: string
  cluster: number | null
  warehouses: string[]
  /** Every kind of `RULE_KINDS`, in that order. */
  settings: DpWhySetting[]
  /** Null when no line was ever calculated for the store and item. */
  lastLine: DpLastLine | null
}

import type { LineAverage, LineShelfMinimum, SpeedClassLine } from './demand-planning-forecast'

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
  /** The change request that proposed it (ticket 4730); `''` = none (imported, or written before 4730). */
  requestId: string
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
  /**
   * Ticket 4730: the quantity needed before rounding to packs (the fill-up level less the stock and what was on the way);
   * null for a desktop line (its history keeps no fill-up level).
   */
  need: number | null
  /** Ticket 4730: issued by the warehouse so far (4720). */
  issuedQty: number
  /** Ticket 4730: received by the store so far (4720). */
  receivedQty: number
  /** Ticket 4730: still owed (4723); 0 until the promise night has looked at the line. */
  owedQty: number
  /** Ticket 4730: `DpExpectedStates` — `Expected` | `NoDeliveryExpected` | `NotCovered`; `''` not calculated. */
  expectedStatus: string
  /** Ticket 4730: the day the rest is expected; null when none is. */
  expectedOn: string | null
  /** Spec 4791 ticket 4793: which average ordered and the days left out; null (or absent) when the run's average mode was Off. */
  average?: LineAverage | null
  /** Spec 4791 ticket 4796: the shelf minimum of a slow or rare line; null (or absent) where it does not apply or slow items were Off. */
  shelfMinimum?: LineShelfMinimum | null
}

/** Ticket 4730 (`DpNoLineReasons`): why a store and item has no line. */
export const NO_LINE_REASONS = ['blocked', 'not-in-list', 'no-run-line'] as const
export type NoLineReason = (typeof NO_LINE_REASONS)[number]

/** `DpExpectedStates` (ticket 4723), without the "not calculated" `''`. */
export const EXPECTED_STATES = ['Expected', 'NoDeliveryExpected', 'NotCovered'] as const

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
  /** Ticket 4727: the block in force for the store and item on the day; null = not blocked. */
  block: DpRule | null
  /** Ticket 4728: the uplift in force on the day (its `value` is the percent); null = none, or blocked. */
  uplift: DpRule | null
  /** Ticket 4730: with no line, why (`NO_LINE_REASONS`); `''` when there is a line. */
  noLineReason: string
  /** Spec 4791 ticket 4794: last night's speed class of the store and item; null (or absent) when none is held. */
  speedClass?: SpeedClassLine | null
}

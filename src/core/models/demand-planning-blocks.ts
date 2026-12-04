// Demand planning — blocks and uplifts (BackOffice spec 4715, tickets 4727, 4728, 4730): SIS.Api's
// `GET DemandPlanning/Masters/Blocks|Blocks/Review|Ending|Uplifts` (behind `DemandPlanning:Masters`) and the change requests
// `POST|GET DemandPlanning/Masters/Changes` (behind `DemandPlanning:Masters:Changes`). Camel case of the server's classes.

/** The two kinds of rule this page shows (`DpRuleKinds.Block`, `.Uplift`). */
export const BLOCK_KINDS = ['Block', 'Uplift'] as const
export type BlockKind = (typeof BLOCK_KINDS)[number]

/** Which stores a rule is for (`DpStoreScopes`), most specific first. */
export const BLOCK_STORE_SCOPES = ['store', 'cluster', 'warehouse', 'all'] as const
export type BlockStoreScope = (typeof BLOCK_STORE_SCOPES)[number]

/** Which items a block or uplift is for: an item, a category or a supplier's items (`DpItemScopes`, without "all"). */
export const BLOCK_ITEM_SCOPES = ['item', 'category', 'supplier'] as const
export type BlockItemScope = (typeof BLOCK_ITEM_SCOPES)[number]

/** One row of `dbo.DpRule` (`DpRule`). */
export interface DpRule {
  ruleId: string
  kind: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  /** The first day in force; `1900-01-01` = since always (imported). */
  fromDate: string
  /** The last day in force, inclusive; `9999-12-31` = no end. */
  toDate: string
  /** An uplift's percent (15 = 15 %); unused for a block. */
  value: number
  reason: string
  /** `imported` | `request`. */
  origin: string
  createdBy: string
  addedTime: string
  /** The change request that proposed it; `''` = imported (ticket 4730). */
  requestId: string
}

/** `DpRulePage`: a page of the block lists and the ending list. */
export interface DpRulePage {
  total: number
  page: number
  pageSize: number
  rules: DpRule[]
}

/** `DpChangeRequest` (ticket 4730). */
export interface DpChangeRequest {
  requestId: string
  /** `Block` | `Uplift` | `Activity` | `List` | `Setting`. */
  changeKind: string
  /** `add` | `end` | `change`. */
  action: string
  /** `waiting` | `approved` | `refused`. */
  state: string
  reason: string
  storesInScope: number
  /** `lead` | `category`. */
  approver: string
  targetRuleId: string
  /** An `end`'s last day. */
  endDate: string
  createdBy: string
  addedTime: string
  rules: DpRule[]
  /** The rule an `end` or a `change` acts on. */
  target: DpRule | null
}

export interface DpChangeRequestPage {
  total: number
  page: number
  pageSize: number
  requests: DpChangeRequest[]
}

/** `DpRuleDraft`: one rule of a proposal. `toDate` null = no end. */
export interface DpRuleDraft {
  kind: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  fromDate: string
  toDate: string | null
  value: number
}

/** `DpProposal`, the body of `POST DemandPlanning/Masters/Changes`. */
export interface DpProposal {
  action: 'add'
  reason: string
  rules: DpRuleDraft[]
}

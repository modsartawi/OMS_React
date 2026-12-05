// Demand planning — blocks and uplifts (BackOffice spec 4715, tickets 4727, 4728, 4730): SIS.Api's
// `GET DemandPlanning/Masters/Blocks|Blocks/Review|Ending|Uplifts` (behind `DemandPlanning:Masters`) and the change requests
// `POST|GET DemandPlanning/Masters/Changes` (behind `DemandPlanning:Masters:Changes`; their model is `./demand-planning-changes`).
// Camel case of the server's classes.
import type { DpRequestRule } from './demand-planning-changes'

/** The two kinds of rule this page shows (`DpRuleKinds.Block`, `.Uplift`). */
export const BLOCK_KINDS = ['Block', 'Uplift'] as const
export type BlockKind = (typeof BLOCK_KINDS)[number]

/** Which stores a rule is for (`DpStoreScopes`), most specific first. */
export const BLOCK_STORE_SCOPES = ['store', 'cluster', 'warehouse', 'all'] as const
export type BlockStoreScope = (typeof BLOCK_STORE_SCOPES)[number]

/** Which items a block or uplift is for: an item, a category or a supplier's items (`DpItemScopes`, without "all"). */
export const BLOCK_ITEM_SCOPES = ['item', 'category', 'supplier'] as const
export type BlockItemScope = (typeof BLOCK_ITEM_SCOPES)[number]

/** One row of `dbo.DpRule` (`DpRule`), as the block and uplift lists ship it: the change-request model's rule. */
export type DpRule = DpRequestRule

/** `DpRulePage`: a page of the block lists and the ending list. */
export interface DpRulePage {
  total: number
  page: number
  pageSize: number
  rules: DpRule[]
}

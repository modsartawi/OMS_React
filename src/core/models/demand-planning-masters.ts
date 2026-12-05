// Demand planning — the masters on the web (BackOffice spec 4715): a store's item list and its exceptions (ticket 4729), and
// change requests (ticket 4730). Camel case of the server's classes, as it ships them.
//
// - `GET DemandPlanning/Masters/ItemList?store=&day=&source=&page=&pageSize=` (`DpStoreListView`), view grant, 404 where
//   `DemandPlanning:Masters` is off;
// - `GET DemandPlanning/Masters/Exceptions?store=|cluster=&day=` (`DpListExceptionsView`), the same;
// - `GET DemandPlanning/Masters/Rules?kind=&storeScope=&storeKey=&itemScope=&itemKey=&store=&item=&day=&waiting=&ended=&page=&pageSize=`
//   (`DpRuleListView`, the 4726 follow-up; Block, Uplift, ActivityFloor, ActivityCap and List kinds by review fix 7), the same;
// The change requests that change them are `./demand-planning-changes` (one model for every masters page).
import type { DpRule } from './demand-planning-why'

/** A rule as the masters routes ship it: `DpRule`, with the change request that proposed it (`''` = none, imported). */
export type DpMasterRule = DpRule

/** A rule as the rules list shows it (`DpListedRule`): the rule, its rank, whether it is in force on the day, its request's state. */
export interface DpListedRule extends DpRule {
  /** `''` (no request), `waiting` or `approved`. */
  requestState: string
  /** On the day, and its request (if any) approved. */
  inForce: boolean
  /** Place mode only (null otherwise): the rule the resolver puts in force for the store and item. */
  wins: boolean | null
}

/** `DpRuleListView`: a page of the rules list. */
export interface DpRuleListView {
  day: string
  total: number
  page: number
  pageSize: number
  rules: DpListedRule[]
}

/** Where an item of a store's list comes from (`DpListSources`). */
export const LIST_SOURCES = ['matrix', 'added', 'removed'] as const
export type ListSource = (typeof LIST_SOURCES)[number]

/** One item of a store's list on a day (`DpListItem`). */
export interface DpListItem {
  item: string
  /** The matrix's category (`''` when the matrix does not know the item). */
  category: string
  grade: number | null
  /** The store's cluster in the item's category. */
  cluster: number | null
  inMatrix: boolean
  /** The store may order it. */
  inList: boolean
  source: ListSource | string
  /** The exception in force; null when the matrix decided. */
  exception: DpMasterRule | null
}

/** A store's list on a day (`DpStoreListView`): the counts of the whole list and one page of it. */
export interface DpStoreListView {
  store: string
  day: string
  inList: number
  matrix: number
  added: number
  removed: number
  total: number
  page: number
  pageSize: number
  items: DpListItem[]
}

export interface DpListException {
  rule: DpMasterRule
  /** True: it adds the item; false: it removes it. */
  added: boolean
  /** In force on the day (false: it starts later). */
  inForce: boolean
}

/** The exceptions of one store or one cluster not ended before the day (`DpListExceptionsView`). */
export interface DpListExceptionsView {
  storeScope: string
  storeKey: string
  day: string
  exceptions: DpListException[]
}

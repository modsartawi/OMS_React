// Demand planning — the masters on the web (BackOffice spec 4715): a store's item list and its exceptions (ticket 4729), and
// change requests (ticket 4730). Camel case of the server's classes, as it ships them.
//
// - `GET DemandPlanning/Masters/ItemList?store=&day=&source=&page=&pageSize=` (`DpStoreListView`), view grant, 404 where
//   `DemandPlanning:Masters` is off;
// - `GET DemandPlanning/Masters/Exceptions?store=|cluster=&day=` (`DpListExceptionsView`), the same;
// - `POST DemandPlanning/Masters/Changes` (`DpProposal` -> `DpChangeRequest`), `BackOfficeScreen[DemandPlanningMasters, 01]`,
//   404 where `DemandPlanning:Masters:Changes` is off.
import type { DpRule } from './demand-planning-why'

/** A rule as 4730 ships it: with the change request that proposed it (`''` = none, an imported rule). */
export type DpMasterRule = DpRule & { requestId: string }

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

/** The actions of a change request (`DpChangeActions`). */
export const CHANGE_ACTIONS = ['add', 'end', 'change'] as const
export type ChangeAction = (typeof CHANGE_ACTIONS)[number]

/** `DpChangeStates`. */
export const CHANGE_STATES = ['waiting', 'approved', 'refused'] as const

/** Who approves (`DpApprovers`): the lead under the store threshold, the category manager above. */
export const APPROVERS = ['lead', 'category'] as const

/** One rule a request adds (`DpRuleDraft`). `toDate` absent = no end. */
export interface DpRuleDraft {
  kind: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  fromDate: string
  toDate?: string
  value: number
}

/** A proposed change (`DpProposal`). */
export interface DpProposal {
  action: ChangeAction
  reason: string
  rules: DpRuleDraft[]
  targetRuleId?: string
  endDate?: string
}

/** The request the server opened (`DpChangeRequest`). */
export interface DpChangeRequest {
  requestId: string
  changeKind: string
  action: string
  state: string
  reason: string
  storesInScope: number
  approver: string
  targetRuleId: string
  endDate: string
  createdBy: string
  addedTime: string
  decidedBy: string
  decidedTime: string
  refusalReason: string
  rules: DpMasterRule[]
  target: DpMasterRule | null
}

/**
 * The store list's filter (oms 1073; BackOffice 5053 `POST WasfatyWeb/WpOrders/List`): one store, a range of whole days on
 * the order's created time — at most 31, both ends counted — and one status or every one. Checked here before any call,
 * so the door's refusals (`WPO-05301..03`) are the backstop, not the guide. Pure: no React, no `t`.
 *
 * In page state only, never the address (spec 5048 D2: the whole console keeps its reads out of the URL).
 */
import { WP_ORDER_LIST_MAX_DAYS, WP_ORDER_LIST_PAGE_SIZE, type WpOrderListRequest, type WpOrderListStatus } from '@/core/models/wasfaty-plus-orders'
import { addDays, localToday, windowProblem, type LocalDate } from '@/core/util/date-window'

export interface StoreListFilter {
  store: string
  from: LocalDate
  to: LocalDate
  status: WpOrderListStatus | ''
}

/** Why the filter may not be listed, or `null` when it may. */
export type StoreListProblem = 'storeRequired' | 'invalid' | 'reversed' | 'tooLong'

/** The store as the door matches it: trimmed, upper-case. */
const cleanStore = (store: string) => store.trim().toUpperCase()

export function storeListProblem(filter: StoreListFilter): StoreListProblem | null {
  if (cleanStore(filter.store) === '') return 'storeRequired'
  const problem = windowProblem(filter.from, filter.to, { maxDays: WP_ORDER_LIST_MAX_DAYS })
  return problem === 'outOfBounds' ? null : problem
}

/** A new list's filter: no store yet, the last seven days, every status. */
export function initialStoreListFilter(now: Date = new Date()): StoreListFilter {
  const today = localToday(now)
  return { store: '', from: addDays(today, -6), to: today, status: '' }
}

/** The door's body for one page of the filter. */
export function storeListRequest(filter: StoreListFilter, page: number): WpOrderListRequest {
  return {
    storeCode: cleanStore(filter.store),
    fromDate: filter.from,
    toDate: filter.to,
    status: filter.status,
    page: Math.max(1, Math.floor(page)),
    pageSize: WP_ORDER_LIST_PAGE_SIZE,
  }
}

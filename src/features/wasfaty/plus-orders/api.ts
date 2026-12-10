/**
 * The Wasfaty+ order console's doors (oms 1071-1073; BackOffice 5049-5053, `WasfatyPlusOrdersWebEndpoints`), cookie
 * only, behind `BackOfficeScreen[WasfatyPlusOrders, 03]`. Every one is POST with its term, order id or filter in the
 * BODY: the term may be a national id and an order id is base64, so neither rides in a URL (spec 5048 D2). The answers
 * are read field by field (`@/core/models/wasfaty-plus-orders`, `@/core/models/wasfaty-plus-order-activity`).
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { queryOptions, type UseMutationOptions } from '@tanstack/react-query'
import { api, apiErrorCode, apiErrorMessage } from '@/core/api'
import {
  WP_ORDER_CONSOLE_ERRORS,
  readWpOrderDetail,
  readWpOrderListResult,
  readWpOrderSearchResult,
  readWpPatientDetails,
  type WpOrderDetail,
  type WpOrderListResult,
  type WpOrderSearchResult,
  type WpPatientDetails,
} from '@/core/models/wasfaty-plus-orders'
import { readWpLiveCheck, readWpOrderProcessing, type WpLiveCheck, type WpOrderProcessing } from '@/core/models/wasfaty-plus-order-activity'
import { initialStoreListFilter, storeListRequest, type StoreListFilter } from './store-list'

/** Every Wasfaty+ order read sits under this prefix. The keys live in memory only, never in the address. */
export const WP_ORDERS_KEY = ['wasfaty', 'wp-orders'] as const
export const wpOrderSearchKey = (term: string) => [...WP_ORDERS_KEY, 'search', term] as const
export const wpOrderDetailKey = (orderId: string) => [...WP_ORDERS_KEY, 'detail', orderId] as const
export const wpOrderProcessingKey = (orderId: string) => [...WP_ORDERS_KEY, 'processing', orderId] as const
export const wpOrderLiveCheckKey = (orderId: string) => [...WP_ORDERS_KEY, 'live-check', orderId] as const
export const wpOrderListKey = (filter: StoreListFilter, page: number) => [...WP_ORDERS_KEY, 'list', storeListRequest(filter, page)] as const

export const wpOrdersApi = {
  /** `POST WasfatyWeb/WpOrders/Search` `{term}` — the matches, newest first, and the kinds of number searched. */
  async search(term: string): Promise<WpOrderSearchResult> {
    return readWpOrderSearchResult(await api.post<unknown>('WasfatyWeb/WpOrders/Search', { term: term.trim() }))
  },

  /** `POST WasfatyWeb/WpOrders/Detail` `{orderId}` — one order with its stamps, lines, trade drugs and timeline. */
  async detail(orderId: string): Promise<WpOrderDetail> {
    return readWpOrderDetail(await api.post<unknown>('WasfatyWeb/WpOrders/Detail', { orderId }))
  },

  /** `POST WasfatyWeb/WpOrders/Processing` `{orderId}` — the outbox jobs and the calls to Wasfaty+, read on demand. */
  async processing(orderId: string): Promise<WpOrderProcessing> {
    return readWpOrderProcessing(await api.post<unknown>('WasfatyWeb/WpOrders/Processing', { orderId }))
  },

  /** `POST WasfatyWeb/WpOrders/LiveCheck` `{orderId}` — Wasfaty+'s view beside ours, asked now. */
  async liveCheck(orderId: string): Promise<WpLiveCheck> {
    return readWpLiveCheck(await api.post<unknown>('WasfatyWeb/WpOrders/LiveCheck', { orderId }))
  },

  /** `POST WasfatyWeb/WpOrders/List` `{storeCode, fromDate, toDate, status, page, pageSize}` (5053) — one page of a
   *  store's orders, newest first, the national id masked. */
  async list(filter: StoreListFilter, page: number): Promise<WpOrderListResult> {
    const request = storeListRequest(filter, page)
    return readWpOrderListResult(await api.post<unknown>('WasfatyWeb/WpOrders/List', request), request)
  },

  /** `POST WasfatyWeb/WpOrders/Reveal` `{orderId}` (5052) — logs the reveal (who, when, which order), then answers the
   *  patient in full. Refusals `WPO-00001`, `WPO-05201`, `WPO-05202` (not logged, nothing shown). */
  async reveal(orderId: string): Promise<WpPatientDetails> {
    return readWpPatientDetails(await api.post<unknown>('WasfatyWeb/WpOrders/Reveal', { orderId }))
  },
}

/** The door's "no Wasfaty+ order has this order id" (`WPO-00001`), which every read of one order can answer. */
export const isWpOrderNotFound = (err: unknown): boolean => apiErrorCode(err) === WP_ORDER_CONSOLE_ERRORS.orderNotFound

/** What a failed read of one order says: the section's own "not found" for `WPO-00001`, else the server's message. */
export const wpOrderErrorMessage = (err: unknown, notFound: string, fallback: string): string =>
  isWpOrderNotFound(err) ? notFound : apiErrorMessage(err, fallback)

/**
 * A read made only when the agent asks (oms 1072): never by itself (`enabled: false`), never retried, never stale while
 * the order is open — and dropped the moment nothing shows it (`gcTime: 0`). The order's view is keyed by its order id,
 * so closing or switching the order lets go of the answer, and reopening the order starts with the button again.
 */
const ON_DEMAND = { enabled: false, retry: false, staleTime: Infinity, gcTime: 0 } as const

/** "Check with Wasfaty+ now" (5051), on demand. */
export const wpOrderLiveCheckQuery = (orderId: string) =>
  queryOptions({ queryKey: wpOrderLiveCheckKey(orderId), queryFn: () => wpOrdersApi.liveCheck(orderId), ...ON_DEMAND })

/** The order's processing (5050), on demand. */
export const wpOrderProcessingQuery = (orderId: string) =>
  queryOptions({ queryKey: wpOrderProcessingKey(orderId), queryFn: () => wpOrdersApi.processing(orderId), ...ON_DEMAND })

/**
 * One page of a store's list (5053), read once **List** is pressed (`listed`). A page turn keeps the page it leaves on
 * screen until the next one comes, so the table and its pager stay put and the pager reads busy. Only a page turn: another
 * filter is another list, and the last one's page is never shown as its.
 */
export const wpOrderListQuery = (listed: { filter: StoreListFilter; page: number } | null) => {
  const request = storeListRequest(listed?.filter ?? initialStoreListFilter(), listed?.page ?? 0)
  const sameFilter = (key: readonly unknown[]) => {
    const was = key[key.length - 1] as typeof request | undefined
    return was !== undefined && JSON.stringify({ ...was, page: 0 }) === JSON.stringify({ ...request, page: 0 })
  }
  return queryOptions({
    queryKey: wpOrderListKey(listed?.filter ?? initialStoreListFilter(), listed?.page ?? 0),
    queryFn: () => wpOrdersApi.list(listed!.filter, listed!.page),
    enabled: listed !== null,
    retry: false,
    placeholderData: (previous, previousQuery) => (previousQuery && sameFilter(previousQuery.queryKey) ? previous : undefined),
  })
}

/**
 * The reveal as a mutation, not a query: a click makes it (and logs it), nothing refetches it, and no query cache ever
 * holds the full details. `gcTime: 0` drops the finished mutation as soon as the order's view lets go of it, so leaving
 * the order keeps nothing (spec 5048 D5).
 */
export function wpPatientReveal(orderId: string): UseMutationOptions<WpPatientDetails, Error, void> {
  return {
    mutationFn: () => wpOrdersApi.reveal(orderId),
    gcTime: 0,
    retry: false,
  }
}

/**
 * The Wasfaty+ order console's doors (oms 1071-1073; BackOffice 5049-5053, `WasfatyPlusOrdersWebEndpoints`), cookie
 * only, behind `BackOfficeScreen[WasfatyPlusOrders, 03]`. Every one is POST with its term, order id or filter in the
 * BODY: the term may be a national id and an order id is base64, so neither rides in a URL (spec 5048 D2). The answers
 * are read field by field (`@/core/models/wasfaty-plus-orders`, `@/core/models/wasfaty-plus-order-activity`).
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/core/api'
import {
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
import { storeListRequest, type StoreListFilter } from './store-list'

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
    return readWpOrderListResult(await api.post<unknown>('WasfatyWeb/WpOrders/List', storeListRequest(filter, page)))
  },

  /** `POST WasfatyWeb/WpOrders/Reveal` `{orderId}` (5052) — logs the reveal (who, when, which order), then answers the
   *  patient in full. Refusals `WPO-00001`, `WPO-05201`, `WPO-05202` (not logged, nothing shown). */
  async reveal(orderId: string): Promise<WpPatientDetails> {
    return readWpPatientDetails(await api.post<unknown>('WasfatyWeb/WpOrders/Reveal', { orderId }))
  },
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

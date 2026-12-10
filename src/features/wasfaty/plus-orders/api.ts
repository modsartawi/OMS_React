/**
 * The Wasfaty+ order console's doors (oms 1071, 1072; BackOffice 5049-5051, `WasfatyPlusOrdersWebEndpoints`), cookie only,
 * behind `BackOfficeScreen[WasfatyPlusOrders, 03]`. All are POST with the term or order id in the BODY: the term may be a
 * national id and an order id is base64, so neither rides in a URL (spec 5048 D2). The answers are read field by field
 * (`@/core/models/wasfaty-plus-orders`, `@/core/models/wasfaty-plus-order-activity`).
 *
 * Every call goes through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import { readWpOrderDetail, readWpOrderSearchResult, type WpOrderDetail, type WpOrderSearchResult } from '@/core/models/wasfaty-plus-orders'
import { readWpLiveCheck, readWpOrderProcessing, type WpLiveCheck, type WpOrderProcessing } from '@/core/models/wasfaty-plus-order-activity'

/** Every Wasfaty+ order read sits under this prefix. The keys live in memory only, never in the address. */
export const WP_ORDERS_KEY = ['wasfaty', 'wp-orders'] as const
export const wpOrderSearchKey = (term: string) => [...WP_ORDERS_KEY, 'search', term] as const
export const wpOrderDetailKey = (orderId: string) => [...WP_ORDERS_KEY, 'detail', orderId] as const
export const wpOrderProcessingKey = (orderId: string) => [...WP_ORDERS_KEY, 'processing', orderId] as const
export const wpOrderLiveCheckKey = (orderId: string) => [...WP_ORDERS_KEY, 'live-check', orderId] as const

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
}

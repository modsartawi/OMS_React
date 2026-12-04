/**
 * The other orders' server calls (oms 1035, BackOffice spec 4716 / 4738): SIS.Api's `DemandPlanning/ExtraOrders*` doors,
 * cookie-only, each behind `BackOfficeScreen[DemandPlanningOtherOrders, 03|01|02]`. They exist only where the server's
 * `DemandPlanning:Home` AND `DemandPlanning:OtherOrders` are on (a 404 otherwise). The web enters manual orders only; the
 * other types come from their own producers (1036-1038 add their calls beside these).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { ExtraOrder, ExtraOrderBody, ExtraOrderPage } from '@/core/models/demand-planning-other-orders'

export const OTHER_ORDERS_KEY = ['demand-planning', 'other-orders'] as const

/** The orders one list read carries (newest first); the page says when there are more. */
export const LIST_PAGE = 200

/** An order read as the server sends it, its lines never missing. */
const order = (answer: ExtraOrder): ExtraOrder => ({ ...answer, lines: answer?.lines ?? [] })

const path = (orderId: string) => `DemandPlanning/ExtraOrders/${encodeURIComponent(orderId)}`

export const otherOrdersApi = {
  /** `GET DemandPlanning/ExtraOrders?type=Manual&state=&warehouse=` → the first page of manual orders, newest first. */
  async manualList(query: { state: string; warehouse: string }): Promise<ExtraOrderPage> {
    const answer = await api.get<ExtraOrderPage | null>('DemandPlanning/ExtraOrders', {
      type: 'Manual',
      state: query.state,
      warehouse: query.warehouse,
      page: 1,
      pageSize: LIST_PAGE,
    })
    return {
      total: answer?.total ?? 0,
      page: answer?.page ?? 1,
      pageSize: answer?.pageSize ?? LIST_PAGE,
      orders: (answer?.orders ?? []).map(order),
    }
  },

  /** `GET DemandPlanning/ExtraOrders/{orderId}` → one order, each line with the run it was drawn into. */
  async one(orderId: string): Promise<ExtraOrder> {
    return order(await api.get<ExtraOrder>(path(orderId)))
  },

  /** `POST DemandPlanning/ExtraOrders` → a manual order, as a draft waiting for approval (a reason is needed). */
  async create(body: ExtraOrderBody): Promise<ExtraOrder> {
    return order(await api.post<ExtraOrder>('DemandPlanning/ExtraOrders', body))
  },

  /** `PUT DemandPlanning/ExtraOrders/{orderId}` → a draft replaced. */
  async update(orderId: string, body: ExtraOrderBody): Promise<ExtraOrder> {
    return order(await api.put<ExtraOrder>(path(orderId), body))
  },

  /** `POST …/Approve` → approved; refused `DP-XO-OWN-APPROVAL` for its author. */
  async approve(orderId: string): Promise<ExtraOrder> {
    return order(await api.post<ExtraOrder>(`${path(orderId)}/Approve`, {}))
  },

  /** `POST …/Cancel` → a draft or approved order cancelled; lines already drawn stay drawn. */
  async cancel(orderId: string): Promise<ExtraOrder> {
    return order(await api.post<ExtraOrder>(`${path(orderId)}/Cancel`, {}))
  },
}

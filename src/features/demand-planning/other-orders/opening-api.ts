/**
 * The opening orders' server calls (oms 1037, BackOffice spec 4716 / 4742): SIS.Api's `DemandPlanning/OpeningOrders*` doors,
 * cookie-only, each behind `BackOfficeScreen[DemandPlanningOpening, 03|01|02]`. They exist only where the server's
 * `DemandPlanning:Home`, `DemandPlanning:OtherOrders` AND `DemandPlanning:OtherOrders:Opening` are on (a 404 otherwise).
 * Every write answers the whole order. Beside `./api` (the manual orders') so parallel tickets do not edit one file.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type {
  OpeningLineBody,
  OpeningOrder,
  OpeningOrderBody,
  OpeningOrderPage,
  OpeningPartBody,
} from '@/core/models/demand-planning-opening'

export const OPENING_KEY = ['demand-planning', 'opening-orders'] as const

/** The orders one list read carries (newest first); the page says when there are more. */
export const OPENING_LIST_PAGE = 200

/** An order read as the server sends it, its lines and parts (and each part's lines) never missing. */
const order = (answer: OpeningOrder): OpeningOrder => ({
  ...answer,
  lines: answer?.lines ?? [],
  parts: (answer?.parts ?? []).map((p) => ({ ...p, lines: p?.lines ?? [] })),
})

const path = (openingId: string) => `DemandPlanning/OpeningOrders/${encodeURIComponent(openingId)}`

export const openingApi = {
  /** `GET DemandPlanning/OpeningOrders?store=&state=` → the first page, newest first. */
  async list(query: { store: string; state: string }): Promise<OpeningOrderPage> {
    const answer = await api.get<OpeningOrderPage | null>('DemandPlanning/OpeningOrders', {
      store: query.store,
      state: query.state,
      page: 1,
      pageSize: OPENING_LIST_PAGE,
    })
    return {
      total: answer?.total ?? 0,
      page: answer?.page ?? 1,
      pageSize: answer?.pageSize ?? OPENING_LIST_PAGE,
      orders: (answer?.orders ?? []).map(order),
    }
  },

  /** `GET DemandPlanning/OpeningOrders/{openingId}` → one order with its lines and parts. */
  async one(openingId: string): Promise<OpeningOrder> {
    return order(await api.get<OpeningOrder>(path(openingId)))
  },

  /** `POST DemandPlanning/OpeningOrders` → built from the store's cluster; refused for a store with sales history. */
  async generate(body: OpeningOrderBody): Promise<OpeningOrder> {
    return order(await api.post<OpeningOrder>('DemandPlanning/OpeningOrders', body))
  },

  /** `PUT …/Lines/{lineId}` → a line's quantity (whole packs) or the line removed, until it is released. */
  async updateLine(openingId: string, lineId: string, body: OpeningLineBody): Promise<OpeningOrder> {
    return order(await api.put<OpeningOrder>(`${path(openingId)}/Lines/${encodeURIComponent(lineId)}`, body))
  },

  /** `POST …/Parts` → a part released (a category, or chosen lines), a draft waiting for approval. */
  async releasePart(openingId: string, body: OpeningPartBody): Promise<OpeningOrder> {
    return order(await api.post<OpeningOrder>(`${path(openingId)}/Parts`, body))
  },

  /** `POST …/Parts/{partId}/Approve` → approved; refused `DP-XO-OWN-APPROVAL` for its author. */
  async approvePart(openingId: string, partId: string): Promise<OpeningOrder> {
    return order(await api.post<OpeningOrder>(`${path(openingId)}/Parts/${encodeURIComponent(partId)}/Approve`, {}))
  },

  /** `POST …/Parts/{partId}/Cancel` → cancelled; its undrawn lines are free again. */
  async cancelPart(openingId: string, partId: string): Promise<OpeningOrder> {
    return order(await api.post<OpeningOrder>(`${path(openingId)}/Parts/${encodeURIComponent(partId)}/Cancel`, {}))
  },

  /** `POST …/Finish` → finished: the regular order orders for the store again. */
  async finish(openingId: string): Promise<OpeningOrder> {
    return order(await api.post<OpeningOrder>(`${path(openingId)}/Finish`, {}))
  },
}

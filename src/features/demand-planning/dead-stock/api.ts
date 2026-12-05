/**
 * Dead stock's server calls (oms 1051, BackOffice spec 4802): SIS.Api's `DemandPlanning/DeadStock*`, cookie-only.
 *
 * - The list (BackOffice 4803): `Stores`, `Stores/{store}` behind `BackOfficeScreen[DemandPlanningDeadStock, 01]`. Absent
 *   (a bare 404) unless `DemandPlanning:Home` and `DemandPlanning:DeadStock` are on.
 * - The returns (4805): `Returns`, `Returns/{id}`, `Stores/{store}/Return`, the same grant; absent unless
 *   `DemandPlanning:DeadStock:Returns` is on too.
 * - The decision (4806): `Returns/{id}/Approve|Refuse|Resend` behind `:02`; absent unless
 *   `DemandPlanning:DeadStock:Returns:Send` is on too. Which return a holder may decide is the server's.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { DeadReturn, DeadStoreList, DeadSummary, ReturnList, StoreReturn } from '@/core/models/demand-planning-dead-stock'

export const DEAD_STOCK_KEY = ['demand-planning', 'dead-stock'] as const
const BASE = 'DemandPlanning/DeadStock'

/** The pages' query keys, all under `DEAD_STOCK_KEY` (a decision invalidates `returnsAll` and the list). */
export const deadStockKeys = {
  summary: () => [...DEAD_STOCK_KEY, 'stores'] as const,
  store: (store: string, route: string, page: number) => [...DEAD_STOCK_KEY, 'store', store, { route, page }] as const,
  storeReturn: (store: string) => [...DEAD_STOCK_KEY, 'store-return', store] as const,
  returnsAll: () => [...DEAD_STOCK_KEY, 'returns'] as const,
  returns: (filter: { state: string; region: string; store: string; page: number }) => [...DEAD_STOCK_KEY, 'returns', 'list', filter] as const,
  oneReturn: (returnId: string) => [...DEAD_STOCK_KEY, 'returns', 'one', returnId] as const,
}

/** A return as the server answers it, its lines never null. */
const returnOf = (ret: DeadReturn): DeadReturn => ({ ...ret, lines: ret?.lines ?? [] })

export const deadStockApi = {
  /** `GET …/Stores?region=` → the night, the switches, the totals and the stores the reader may see (largest value first). */
  async stores(region = ''): Promise<DeadSummary> {
    const answer = await api.get<DeadSummary>(`${BASE}/Stores`, { region })
    return { ...answer, byRoute: answer?.byRoute ?? [], regions: answer?.regions ?? [], stores: answer?.stores ?? [] }
  },

  /** `GET …/Stores/{store}?route=&page=&pageSize=` → the store's lines, the largest value first, each with its route parts. */
  async store(store: string, query: { route?: string; page?: number; pageSize?: number } = {}): Promise<DeadStoreList> {
    const answer = await api.get<DeadStoreList>(`${BASE}/Stores/${encodeURIComponent(store)}`, query)
    return { ...answer, byRoute: answer?.byRoute ?? [], lines: (answer?.lines ?? []).map((l) => ({ ...l, parts: l.parts ?? [] })) }
  },

  /** `GET …/Stores/{store}/Return` → the store's one return proposed or on its way, with its lines; `return: null` = none. */
  async storeReturn(store: string): Promise<StoreReturn> {
    const answer = await api.get<StoreReturn>(`${BASE}/Stores/${encodeURIComponent(store)}/Return`)
    return { store: answer?.store ?? store, return: answer?.return ? returnOf(answer.return) : null }
  },

  /** `GET …/Returns?region=&store=&state=&page=&pageSize=` → the returns (`state`: proposed, open, closed, or one state). */
  async returns(query: { region?: string; store?: string; state?: string; page?: number; pageSize?: number } = {}): Promise<ReturnList> {
    const answer = await api.get<ReturnList>(`${BASE}/Returns`, query)
    return { ...answer, reasons: answer?.reasons ?? [], returns: (answer?.returns ?? []).map(returnOf) }
  },

  /** `GET …/Returns/{returnId}` → one return with its lines (the largest value first). */
  async oneReturn(returnId: string): Promise<DeadReturn> {
    return returnOf(await api.get<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(returnId)}`))
  },

  /** `POST …/Returns/{returnId}/Approve` with `{ removedLines }`: approved without those lines (nothing is saved before). */
  async approve(returnId: string, removedLines: readonly string[]): Promise<DeadReturn> {
    return returnOf(await api.post<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(returnId)}/Approve`, { removedLines: [...removedLines] }))
  },

  /** `POST …/Returns/{returnId}/Refuse` with `{ reasonCode, note }` (a reason of the list; the note required with `other`). */
  async refuse(returnId: string, body: { reasonCode: string; note: string }): Promise<DeadReturn> {
    return returnOf(
      await api.post<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(returnId)}/Refuse`, { reasonCode: body.reasonCode, note: body.note.trim() }),
    )
  },

  /** `POST …/Returns/{returnId}/Resend` (no body): a return whose send failed goes to the store again. */
  async resend(returnId: string): Promise<DeadReturn> {
    return returnOf(await api.post<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(returnId)}/Resend`, undefined))
  },
}

/**
 * Dead stock's server calls (oms 1051, BackOffice spec 4802): SIS.Api's `DemandPlanning/DeadStock*`, cookie-only.
 *
 * - The list (BackOffice 4803): `Stores`, `Stores/{store}` behind `BackOfficeScreen[DemandPlanningDeadStock, 01]`. Absent
 *   (a bare 404) unless `DemandPlanning:Home` and `DemandPlanning:DeadStock` are on.
 * - The returns (4805): `Returns`, `Returns/{id}`, `Stores/{store}/Return`, the same grant; absent unless
 *   `DemandPlanning:DeadStock:Returns` is on too.
 * - The decision (4806): `Returns/{id}/Approve|Refuse|Resend` behind `:02`; absent unless
 *   `DemandPlanning:DeadStock:Returns:Send` is on too. Which return a holder may decide is the server's.
 * - The ledger (4810, oms 1052): `Ledger`, the view grant; absent unless `DemandPlanning:DeadStock:Ledger` is on too.
 * - The items that sell nowhere (4809, oms 1052): `SellsNowhere`, its `Export` and `{item}/Holders` behind the view
 *   grant, `{item}/Mark` behind `:06`; absent unless `DemandPlanning:DeadStock:SellsNowhere` is on too.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its. How much a page asks for
 * (a page size, the ledger's weeks) is the page's: every read here is handed it.
 */
import { api, type FileResponse } from '@/core/api'
import type {
  DeadLedger,
  DeadLedgerMeasures,
  DeadReturn,
  DeadStoreList,
  DeadSummary,
  ReturnList,
  SellsNowhereHolders,
  SellsNowhereItem,
  SellsNowhereList,
  StoreReturn,
} from '@/core/models/demand-planning-dead-stock'
import type { SellsNowhereFilter } from './sells-nowhere'

export const DEAD_STOCK_KEY = ['demand-planning', 'dead-stock'] as const
const BASE = 'DemandPlanning/DeadStock'

/** The pages' query keys, all under `DEAD_STOCK_KEY` (a decision invalidates `returnsAll` and the list). */
export const deadStockKeys = {
  summary: () => [...DEAD_STOCK_KEY, 'stores'] as const,
  store: (store: string, route: string, page: number) => [...DEAD_STOCK_KEY, 'store', store, { route, page }] as const,
  storeReturn: (store: string) => [...DEAD_STOCK_KEY, 'store-return', store] as const,
  returnsAll: () => [...DEAD_STOCK_KEY, 'returns'] as const,
  returns: (filter: { state: string; region: string; store: string; page: number }) =>
    [...DEAD_STOCK_KEY, 'returns', 'list', filter] as const,
  oneReturn: (returnId: string) => [...DEAD_STOCK_KEY, 'returns', 'one', returnId] as const,
  // oms 1052
  ledger: (by: string, key: string) => [...DEAD_STOCK_KEY, 'ledger', by, key] as const,
  sellsNowhereAll: () => [...DEAD_STOCK_KEY, 'sells-nowhere'] as const,
  sellsNowhere: (filter: SellsNowhereFilter & { page: number }) => [...DEAD_STOCK_KEY, 'sells-nowhere', 'list', filter] as const,
  holders: (item: string) => [...DEAD_STOCK_KEY, 'sells-nowhere', 'holders', item] as const,
}

/** Nothing measured: both shares unknown (null, never 0). */
const NO_MEASURES: DeadLedgerMeasures = {
  transferSoldShare: null,
  transfersMeasured: 0,
  transferReceivedQty: 0,
  transferSoldQty: 0,
  returnReissuedShare: null,
  returnsMeasured: 0,
  returnLinesMeasured: 0,
  returnReturnedQty: 0,
  returnReissuedQty: 0,
}

/** A return as the server answers it, its lines never null; its reasons null where the server sends none (inside a list). */
const returnOf = (ret: DeadReturn): DeadReturn => ({ ...ret, lines: ret?.lines ?? [], reasons: ret?.reasons ?? null })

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

  /**
   * `POST …/Returns/{returnId}/Approve` with `{ version, removedLines }`: the return as the approver read it (its
   * `version`, sent back unchanged) is approved without those lines; nothing is saved before. The night rebuilds a
   * proposed return in place: an older version is refused `DP-RETURN-CHANGED` and nothing is written.
   */
  async approve(ret: Pick<DeadReturn, 'returnId' | 'version'>, removedLines: readonly string[]): Promise<DeadReturn> {
    const body = { version: ret.version, removedLines: [...removedLines] }
    return returnOf(await api.post<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(ret.returnId)}/Approve`, body))
  },

  /** `POST …/Returns/{returnId}/Refuse` with `{ reasonCode, note }` (a reason of the list; the note required with `other`). */
  async refuse(returnId: string, body: { reasonCode: string; note: string }): Promise<DeadReturn> {
    return returnOf(
      await api.post<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(returnId)}/Refuse`, {
        reasonCode: body.reasonCode,
        note: body.note.trim(),
      }),
    )
  },

  /** `POST …/Returns/{returnId}/Resend` (no body): a return whose send failed goes to the store again. */
  async resend(returnId: string): Promise<DeadReturn> {
    return returnOf(await api.post<DeadReturn>(`${BASE}/Returns/${encodeURIComponent(returnId)}/Resend`, undefined))
  },

  // ── oms 1052 ─────────────────────────────────────────────────────────────────────────────────────────────────────

  /** `GET …/Ledger?by=chain|region|store&key=&weeks=13` → the value, 13 weeks of entries and exits, the two measures, the children. */
  async ledger(target: { by: string; key: string }, weeks: number): Promise<DeadLedger> {
    const answer = await api.get<DeadLedger>(`${BASE}/Ledger`, { by: target.by, key: target.key, weeks })
    return {
      ...answer,
      referenceDay: answer?.referenceDay ?? null,
      weeks: answer?.weeks ?? [],
      children: answer?.children ?? [],
      measures: { ...NO_MEASURES, ...answer?.measures },
    }
  },

  /** `GET …/SellsNowhere?manager=&category=&topCategory=&classB=&mark=&page=&pageSize=` → a manager's items, the largest value first. */
  async sellsNowhere(query: SellsNowhereFilter & { page: number; pageSize: number }): Promise<SellsNowhereList> {
    const answer = await api.get<SellsNowhereList>(`${BASE}/SellsNowhere`, { ...query })
    return {
      ...answer,
      items: answer?.items ?? [],
      managers: answer?.managers ?? [],
      categories: answer?.categories ?? [],
      marks: answer?.marks ?? [],
    }
  },

  /** `GET …/SellsNowhere/{item}/Holders` → the stores (the largest value first), then the warehouses holding the item. */
  async holders(item: string): Promise<SellsNowhereHolders> {
    const answer = await api.get<SellsNowhereHolders>(`${BASE}/SellsNowhere/${encodeURIComponent(item)}/Holders`)
    return { ...answer, holders: answer?.holders ?? [] }
  },

  /**
   * `POST …/SellsNowhere/{item}/Mark` with `{ mark, note }` (grant 06) → the item's row as the list now shows it; null
   * when the item is not on the list that is current by then (the night built a new one meanwhile): the mark is saved.
   */
  mark(item: string, body: { mark: string; note: string }): Promise<SellsNowhereItem | null> {
    const sent = { mark: body.mark, note: body.note.trim() }
    return api.post<SellsNowhereItem | null>(`${BASE}/SellsNowhere/${encodeURIComponent(item)}/Mark`, sent)
  },

  /** `GET …/SellsNowhere/Export?…` → every item the filters match as the server's workbook (never built here). */
  exportSellsNowhere(filter: SellsNowhereFilter): Promise<FileResponse> {
    return api.blob(`${BASE}/SellsNowhere/Export`, { ...filter })
  },
}

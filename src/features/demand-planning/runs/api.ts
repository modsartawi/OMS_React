/**
 * The Runs page's server calls (oms 1018, BackOffice 4703): SIS.Api's `DemandPlanning/*` run doors, cookie-only, each behind
 * `BackOfficeScreen[DemandPlanning, …]`. They exist only where the server's `DemandPlanning:Home` AND
 * `DemandPlanning:RunWorker` are on (a 404 otherwise).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api, type FileResponse } from '@/core/api'
import type {
  Run,
  RunOrderLine,
  RunOrderPage,
  RunOrderStore,
  RunWarehouse,
  StartRunBody,
  StoreList,
  StoreListBody,
} from '@/core/models/demand-planning'

export const RUNS_KEY = ['demand-planning', 'runs'] as const
export const LISTS_KEY = ['demand-planning', 'store-lists'] as const

/** The most lines one page carries (the server's `DemandPlanningOrders.MaxPageSize`). */
export const ORDER_PAGE = 1000

/** A run read as the server sends it, its lists never missing. */
function run(answer: Run): Run {
  return { ...answer, stores: answer?.stores ?? [] }
}

export const runsApi = {
  /** `GET DemandPlanning/Warehouses` → the warehouses a run can be started for, each with its storage locations. */
  async warehouses(): Promise<RunWarehouse[]> {
    const answer = await api.get<RunWarehouse[]>('DemandPlanning/Warehouses')
    return (answer ?? []).map((w) => ({ ...w, storageLocations: w.storageLocations ?? [] }))
  },

  /** `GET DemandPlanning/Runs?day=yyyy-MM-dd` → the day's runs, newest first, without their stores. */
  async day(day: string): Promise<Run[]> {
    const answer = await api.get<Run[]>('DemandPlanning/Runs', { day })
    return (answer ?? []).map(run)
  },

  /** `GET DemandPlanning/Runs/{runId}` → one run with the progress of every store. */
  async one(runId: string): Promise<Run> {
    return run(await api.get<Run>(`DemandPlanning/Runs/${encodeURIComponent(runId)}`))
  },

  /** `POST DemandPlanning/Runs` → the started run. A refusal is a business `ApiError` whose data is `{ code, stores }`. */
  async start(body: StartRunBody): Promise<Run> {
    return run(await api.post<Run>('DemandPlanning/Runs', body))
  },

  /** `GET DemandPlanning/Runs/{runId}/Order` → every store of the run with its lines and units (ticket 4704). */
  async orderStores(runId: string): Promise<RunOrderStore[]> {
    return (await api.get<RunOrderStore[]>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Order`)) ?? []
  },

  /** A store's lines, every page of them (a store has a few hundred; the grid draws only the rows in view). */
  async orderLines(runId: string, store: string): Promise<RunOrderLine[]> {
    const lines: RunOrderLine[] = []
    for (let page = 1; ; page++) {
      const answer = await api.get<RunOrderPage>(
        `DemandPlanning/Runs/${encodeURIComponent(runId)}/Order/${encodeURIComponent(store)}`,
        { page, pageSize: ORDER_PAGE },
      )
      lines.push(...(answer?.lines ?? []))
      if (!answer || answer.lines.length < ORDER_PAGE || lines.length >= answer.total) return lines
    }
  },

  /** `POST DemandPlanning/Runs/{runId}/Export` → the desktop's file, named by the server; kept with the run there. */
  export(runId: string): Promise<FileResponse> {
    return api.postBlob(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Export`)
  },

  /** `GET DemandPlanning/StoreLists` → the caller's own lists, by name. */
  async lists(): Promise<StoreList[]> {
    return ((await api.get<StoreList[]>('DemandPlanning/StoreLists')) ?? []).map((l) => ({ ...l, stores: l.stores ?? [] }))
  },

  createList(body: StoreListBody): Promise<StoreList> {
    return api.post<StoreList>('DemandPlanning/StoreLists', body)
  },

  updateList(listId: string, body: StoreListBody): Promise<StoreList> {
    return api.put<StoreList>(`DemandPlanning/StoreLists/${encodeURIComponent(listId)}`, body)
  },

  deleteList(listId: string): Promise<boolean> {
    return api.del<boolean>(`DemandPlanning/StoreLists/${encodeURIComponent(listId)}`)
  },
}

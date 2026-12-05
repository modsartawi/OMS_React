/**
 * The Runs page's server calls (oms 1018, BackOffice 4703): SIS.Api's `DemandPlanning/*` run doors, cookie-only, each behind
 * `BackOfficeScreen[DemandPlanning, …]`. They exist only where the server's `DemandPlanning:Home` AND
 * `DemandPlanning:RunWorker` are on (a 404 otherwise).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api, type FileResponse } from '@/core/api'
import type {
  Comparison,
  MasterDifferenceView,
  Release,
  ReleaseLinePage,
  ReleasePreview,
  Run,
  RunOrderLine,
  RunOrderPage,
  RunOrderStore,
  RunWarehouse,
  StartRunBody,
  StoreList,
  StoreListBody,
  UnmetLine,
  UnmetSummary,
} from '@/core/models/demand-planning'
import { READ_CAP, readAll } from './paging'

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

  // ---- the release (oms 1020, BackOffice 4706 / 4708) ----

  /** `GET DemandPlanning/Runs/{runId}/Release` → the warehouse's switch now and the run's release, if there is one. */
  async release(runId: string): Promise<Release> {
    const answer = await api.get<Release>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Release`)
    return { ...answer, reasons: answer?.reasons ?? {} }
  },

  /** `GET DemandPlanning/Runs/{runId}/Release/Lines` → a page of a released run's lines (`removed` = not sent in full). */
  async releaseLines(
    runId: string,
    query: {
      removed?: boolean
      reason?: string
      store?: string
      page?: number
      pageSize?: number
    },
  ): Promise<ReleaseLinePage> {
    const answer = await api.get<ReleaseLinePage>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Release/Lines`, query)
    return { ...answer, lines: answer?.lines ?? [] }
  },

  /**
   * Every line of a released run (oms 1035 review), read page by page up to `READ_CAP`: the order types and the extra-only
   * lines need all of them, not the first page. `total` is the server's, so a page can say "first N of M" at the cap.
   */
  async allReleaseLines(runId: string, query: { removed?: boolean; reason?: string; store?: string }): Promise<ReleaseLinePage> {
    const read = await readAll((page, pageSize) => runsApi.releaseLines(runId, { ...query, page, pageSize }), ORDER_PAGE, READ_CAP)
    return { total: read.total, page: 1, pageSize: read.lines.length, lines: read.lines }
  },

  /** `POST DemandPlanning/Runs/{runId}/Release/Preview` → the release as it would be now; nothing is kept. */
  async preview(runId: string, waveCode: string): Promise<ReleasePreview> {
    const answer = await api.post<ReleasePreview>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Release/Preview`, { waveCode })
    return {
      ...answer,
      release: { ...answer.release, reasons: answer.release?.reasons ?? {} },
      removed: answer?.removed ?? [],
    }
  },

  /** `POST DemandPlanning/Runs/{runId}/Release` → the kept release. A run is released once (`DP-REL-DONE`). */
  async confirm(runId: string, waveCode: string): Promise<Release> {
    const answer = await api.post<Release>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Release`, { waveCode })
    return { ...answer, reasons: answer?.reasons ?? {} }
  },

  /** `GET DemandPlanning/Runs/{runId}/Release/File` → the upload file as kept, under the desktop's name. */
  releaseFile(runId: string): Promise<FileResponse> {
    return api.blob(`DemandPlanning/Runs/${encodeURIComponent(runId)}/Release/File`)
  },

  // ---- the comparison (BackOffice 4709) and unmet demand (4710) ----

  /** `GET DemandPlanning/Comparison` → a day's release beside SAP's transport orders from the warehouse. */
  async comparison(warehouse: string, day: string): Promise<Comparison> {
    const answer = await api.get<Comparison>('DemandPlanning/Comparison', {
      warehouse,
      day,
    })
    return { ...answer, lines: answer?.lines ?? [] }
  },

  /**
   * `GET DemandPlanning/Runs/{runId}/MasterDifferences` → the run's masters mode and every difference, all pages read (the
   * filter and the export work on the whole list). A 404 is `DemandPlanning:Masters` off on the server.
   */
  async masterDifferences(runId: string): Promise<MasterDifferenceView> {
    const rows: MasterDifferenceView['rows'] = []
    for (let page = 1; ; page++) {
      const answer = await api.get<MasterDifferenceView>(`DemandPlanning/Runs/${encodeURIComponent(runId)}/MasterDifferences`, {
        page,
        pageSize: ORDER_PAGE,
      })
      const got = answer?.rows ?? []
      rows.push(...got)
      if (got.length < ORDER_PAGE || rows.length >= (answer?.total ?? 0)) return { ...answer, rows }
    }
  },

  /** `GET DemandPlanning/Unmet` → unmet demand by warehouse and day, and the top items with their stores. */
  async unmet(query: { from: string; to: string; warehouse?: string; top?: number }): Promise<UnmetSummary> {
    const answer = await api.get<UnmetSummary>('DemandPlanning/Unmet', query)
    return {
      ...answer,
      days: answer?.days ?? [],
      topItems: (answer?.topItems ?? []).map((i) => ({
        ...i,
        topStores: i.topStores ?? [],
      })),
    }
  },

  /** `GET DemandPlanning/Unmet/OtherWarehouse` → the unmet lines another warehouse held the stock for, largest first. */
  async unmetOtherWarehouse(query: {
    from: string
    to: string
    warehouse?: string
    page?: number
    pageSize?: number
  }): Promise<UnmetLine[]> {
    return (await api.get<UnmetLine[]>('DemandPlanning/Unmet/OtherWarehouse', query)) ?? []
  },
}

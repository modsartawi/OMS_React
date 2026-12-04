/**
 * The Runs page's server calls (oms 1018, BackOffice 4703): SIS.Api's `DemandPlanning/*` run doors, cookie-only, each behind
 * `BackOfficeScreen[DemandPlanning, …]`. They exist only where the server's `DemandPlanning:Home` AND
 * `DemandPlanning:RunWorker` are on (a 404 otherwise).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { Run, RunWarehouse, StartRunBody } from '@/core/models/demand-planning'

export const RUNS_KEY = ['demand-planning', 'runs'] as const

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
}

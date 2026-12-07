/**
 * The test bench's, the speed classes' and the shadow differences' server calls (oms 1049, BackOffice spec 4791): SIS.Api's
 * `DemandPlanning/Bench/Runs` (tickets 4792-4796, where `DemandPlanning:Forecast:Bench` is on), `DemandPlanning/SpeedClasses`
 * (4794, where `DemandPlanning:Forecast:SpeedClass` is on) and `DemandPlanning/Forecast/ShadowDifferences` (where a warehouse
 * runs the average or slow items in Shadow or On), cookie-only, behind `BackOfficeScreen[DemandPlanning, 03]` (a run's start
 * `06`). A 404 = the switch is off.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { BenchRun, BenchStartBody, ShadowDifferenceView, SpeedClassStoreCounts } from '@/core/models/demand-planning-forecast'

export const BENCH_KEY = ['demand-planning', 'bench'] as const

/** A run read as the server sends it, its lists never missing. */
function benchRun(answer: BenchRun): BenchRun {
  return { ...answer, methods: answer?.methods ?? [], scores: answer?.scores ?? [] }
}

export const benchApi = {
  /** `POST DemandPlanning/Bench/Runs` → the run, waiting. Refused `DP-BENCH-HISTORY` (with `historyFrom`) or `DP-BENCH-INVALID`. */
  async start(body: BenchStartBody): Promise<BenchRun> {
    return benchRun(await api.post<BenchRun>('DemandPlanning/Bench/Runs', body))
  },

  /** `GET DemandPlanning/Bench/Runs?warehouse=` → the latest runs, newest first ('' = every warehouse). */
  async list(warehouse: string): Promise<BenchRun[]> {
    return ((await api.get<BenchRun[]>('DemandPlanning/Bench/Runs', warehouse ? { warehouse } : undefined)) ?? []).map(benchRun)
  },

  /** `GET DemandPlanning/Bench/Runs/{benchRunId}` → the run with its scores (none until it is done). */
  async one(benchRunId: string): Promise<BenchRun> {
    return benchRun(await api.get<BenchRun>(`DemandPlanning/Bench/Runs/${encodeURIComponent(benchRunId)}`))
  },

  /** `GET DemandPlanning/SpeedClasses?store=` → the store's counts and stock by class, of the latest done night. */
  async speedClasses(store: string): Promise<SpeedClassStoreCounts> {
    const answer = await api.get<SpeedClassStoreCounts>('DemandPlanning/SpeedClasses', { store })
    return { ...answer, classes: answer?.classes ?? [] }
  },

  /** `GET DemandPlanning/Forecast/ShadowDifferences?warehouse=&day=` → per mode, the day's differences. */
  async shadowDifferences(warehouse: string, day: string): Promise<ShadowDifferenceView> {
    const answer = await api.get<ShadowDifferenceView>('DemandPlanning/Forecast/ShadowDifferences', { warehouse, day })
    return { ...answer, average: answer?.average ?? null, slowItems: answer?.slowItems ?? null }
  },
}

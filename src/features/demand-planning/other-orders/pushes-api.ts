/**
 * The pushes' server calls (oms 1036, BackOffice spec 4716 / 4740 / 4741 / 4744): SIS.Api's `DemandPlanning/Pushes*` doors,
 * cookie-only, each behind `BackOfficeScreen[DemandPlanningPushes, 03|01|02]`. They exist only where the server's
 * `DemandPlanning:Home`, `DemandPlanning:OtherOrders` AND `DemandPlanning:OtherOrders:Pushes` are on (a 404 otherwise).
 * Beside `./api` (the manual orders') so parallel tickets do not edit one file.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api, type FileResponse } from '@/core/api'
import type {
  PushMatrix,
  PushMeasure,
  PushMeasurePage,
  PushPlan,
  PushPlanBody,
  PushPlanPage,
  PushResolution,
} from '@/core/models/demand-planning-pushes'

export const PUSHES_KEY = ['demand-planning', 'pushes'] as const

/** The plans (and measured pushes) one list read carries, newest first; the page says when there are more. */
export const PUSH_LIST_PAGE = 200

/** The most pages `measureOf` reads (10,000 measured pushes of one warehouse): a guard, never reached in practice. */
const MEASURE_PAGES = 50

/** A plan read as the server sends it, its lists (and each store's lines) never missing. */
const plan = (answer: PushPlan): PushPlan => ({
  ...answer,
  items: answer?.items ?? [],
  guardsOff: answer?.guardsOff ?? [],
  guards: answer?.guards ?? null,
  rule: answer?.rule ?? null,
  priority: answer?.priority ?? null,
  stores: (answer?.stores ?? []).map((s) => ({ ...s, lines: s?.lines ?? [] })),
})

const resolution = (answer: PushResolution | null): PushResolution => ({
  lines: answer?.lines ?? [],
  storeCount: answer?.storeCount ?? 0,
  itemCount: answer?.itemCount ?? 0,
  units: answer?.units ?? 0,
  matrixNight: answer?.matrixNight ?? '',
  guards: answer?.guards ?? { skipBlocked: true, skipAboveCover: true, coverCeilingDays: 30, shelfMaximum: true },
  checks: answer?.checks ?? [],
  priority: answer?.priority ?? null,
  warehouseStock: answer?.warehouseStock ?? null,
})

const path = (planId: string) => `DemandPlanning/Pushes/${encodeURIComponent(planId)}`

export const pushesApi = {
  /** `GET DemandPlanning/Pushes?state=&warehouse=` → the first page of plans, newest first. */
  async list(query: { state: string; warehouse: string }): Promise<PushPlanPage> {
    const answer = await api.get<PushPlanPage | null>('DemandPlanning/Pushes', {
      state: query.state,
      warehouse: query.warehouse,
      page: 1,
      pageSize: PUSH_LIST_PAGE,
    })
    return {
      total: answer?.total ?? 0,
      page: answer?.page ?? 1,
      pageSize: answer?.pageSize ?? PUSH_LIST_PAGE,
      plans: (answer?.plans ?? []).map(plan),
    }
  },

  /** `GET DemandPlanning/Pushes/{planId}` → one plan, store by store, each line with its release and what the guards saw. */
  async one(planId: string): Promise<PushPlan> {
    return plan(await api.get<PushPlan>(path(planId)))
  },

  /** `GET DemandPlanning/Pushes/Matrix` → the matrix copy the rule reads, the clusters and the regions to choose from. */
  async matrix(): Promise<PushMatrix> {
    const answer = await api.get<PushMatrix | null>('DemandPlanning/Pushes/Matrix')
    return { copy: answer?.copy ?? null, clusters: answer?.clusters ?? [1, 2, 3, 4, 5, 6], regions: answer?.regions ?? [] }
  },

  /** `GET DemandPlanning/Pushes/Template` → the upload's xlsx (Store, Item, Qty). */
  template(): Promise<FileResponse> {
    return api.blob('DemandPlanning/Pushes/Template')
  },

  /** `POST DemandPlanning/Pushes/Upload` (multipart `file`) → the file's lines, checked; refused `DP-PUSH-UPLOAD` with its rows. */
  async upload(file: File): Promise<PushResolution> {
    const form = new FormData()
    form.append('file', file)
    return resolution(await api.upload<PushResolution>('DemandPlanning/Pushes/Upload', form))
  },

  /** `POST DemandPlanning/Pushes/Resolve` → the plan store by store, as the guards see it today; nothing saved. */
  async resolve(body: PushPlanBody): Promise<PushResolution> {
    return resolution(await api.post<PushResolution>('DemandPlanning/Pushes/Resolve', body))
  },

  /** `POST DemandPlanning/Pushes` → a draft waiting for approval. */
  async create(body: PushPlanBody): Promise<PushPlan> {
    return plan(await api.post<PushPlan>('DemandPlanning/Pushes', body))
  },

  /** `PUT DemandPlanning/Pushes/{planId}` → a draft replaced (resolved again). */
  async update(planId: string, body: PushPlanBody): Promise<PushPlan> {
    return plan(await api.put<PushPlan>(path(planId), body))
  },

  /** `POST …/Approve` → approved; refused `DP-XO-OWN-APPROVAL` for its author. */
  async approve(planId: string): Promise<PushPlan> {
    return plan(await api.post<PushPlan>(`${path(planId)}/Approve`, {}))
  },

  /** `POST …/Cancel` → a draft or approved plan cancelled; lines already drawn stay drawn. */
  async cancel(planId: string): Promise<PushPlan> {
    return plan(await api.post<PushPlan>(`${path(planId)}/Cancel`, {}))
  },

  /** `GET DemandPlanning/Pushes/Measures?warehouse=&reading=` → the measured pushes, newest measured first. */
  async measures(query: { warehouse: string; reading: string }): Promise<PushMeasurePage> {
    const answer = await api.get<PushMeasurePage | null>('DemandPlanning/Pushes/Measures', {
      warehouse: query.warehouse,
      reading: query.reading,
      page: 1,
      pageSize: PUSH_LIST_PAGE,
    })
    return {
      total: answer?.total ?? 0,
      page: answer?.page ?? 1,
      pageSize: answer?.pageSize ?? PUSH_LIST_PAGE,
      threshold: answer?.threshold ?? 0.5,
      status: answer?.status ?? '',
      error: answer?.error ?? '',
      plans: answer?.plans ?? [],
    }
  },

  /**
   * One plan's measure, or null when it is not measured yet: its warehouse's measured pushes read page by page until it is
   * found (the Measures door has no plan filter), so a plan older than the newest 200 still shows how it sold.
   */
  async measureOf(planId: string, warehouse: string): Promise<PushMeasure | null> {
    let read = 0
    for (let page = 1; page <= MEASURE_PAGES; page++) {
      const answer = await api.get<PushMeasurePage | null>('DemandPlanning/Pushes/Measures', { warehouse, reading: '', page, pageSize: PUSH_LIST_PAGE })
      const plans = answer?.plans ?? []
      const found = plans.find((m) => m.pushPlanId === planId)
      if (found) return found
      read += plans.length
      if (plans.length === 0 || read >= (answer?.total ?? 0)) return null
    }
    return null
  },
}

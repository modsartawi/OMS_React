/**
 * Change requests (oms 1033): SIS.Api's `DemandPlanning/Masters/Changes` routes (BackOffice 4730 list, get, approve, refuse;
 * 4731 the effect computed again; 4734 the measured changes), behind `DemandPlanning:Masters:Changes` — 404 where it is off.
 * Reads on `DemandPlanning:03`; approve and refuse on `DemandPlanningMasters:02` (+ `06` for a category-level request).
 * Through `@/core/api` (`api-envelope`).
 */
import { api } from '@/core/api'
import type { DpChangeRequest, DpChangeRequestPage, DpMeasuredPage } from '@/core/models/demand-planning-changes'
import { RUNS_KEY } from './api'

export const CHANGES_KEY = [...RUNS_KEY, 'changes'] as const

const path = (requestId: string, tail = '') => `DemandPlanning/Masters/Changes/${encodeURIComponent(requestId)}${tail}`

/** A request as the server ships it, with its lists never null. */
const whole = (r: DpChangeRequest): DpChangeRequest => ({ ...r, rules: r.rules ?? [], target: r.target ?? null })

export const changesApi = {
  /** `GET Masters/Changes?state=&page=&pageSize=`: waiting oldest first, decided latest first. */
  async list(state: string, page: number, pageSize: number): Promise<DpChangeRequestPage> {
    const answer = await api.get<DpChangeRequestPage>('DemandPlanning/Masters/Changes', { state, page, pageSize })
    return { total: answer?.total ?? 0, page: answer?.page ?? page, pageSize: answer?.pageSize ?? pageSize, requests: (answer?.requests ?? []).map(whole) }
  },

  /** `GET Masters/Changes/Measured?status=measured|failed&page=&pageSize=`: the latest measured first. */
  async measured(status: 'measured' | 'failed', page: number, pageSize: number): Promise<DpMeasuredPage> {
    const answer = await api.get<DpMeasuredPage>('DemandPlanning/Masters/Changes/Measured', { status, page, pageSize })
    return {
      total: answer?.total ?? 0,
      page: answer?.page ?? page,
      pageSize: answer?.pageSize ?? pageSize,
      requests: (answer?.requests ?? []).map((m) => ({ ...m, request: whole(m.request) })),
    }
  },

  /** `GET Masters/Changes/{requestId}`, with its effect. */
  async get(requestId: string): Promise<DpChangeRequest> {
    return whole(await api.get<DpChangeRequest>(path(requestId)))
  },

  /** `POST .../Approve` -> the request, approved. */
  async approve(requestId: string): Promise<DpChangeRequest> {
    return whole(await api.post<DpChangeRequest>(path(requestId, '/Approve'), {}))
  },

  /** `POST .../Refuse { reason }` -> the request, refused. */
  async refuse(requestId: string, reason: string): Promise<DpChangeRequest> {
    return whole(await api.post<DpChangeRequest>(path(requestId, '/Refuse'), { reason }))
  },

  /** `POST .../Effect` -> the request, its effect queued again (waiting). */
  async recompute(requestId: string): Promise<DpChangeRequest> {
    return whole(await api.post<DpChangeRequest>(path(requestId, '/Effect'), {}))
  },
}

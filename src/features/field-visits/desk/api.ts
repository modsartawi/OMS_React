/**
 * Field visits' desktop doors on SIS.Api (oms 1062; BackOffice spec 4966 tickets 4968, 4970, 4971, 4972), cookie-only and
 * absent (404) unless `FieldVisits:Enabled` = X. Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and
 * 401 are its. A day is sent as the local wall-clock day (`2026-12-20T00:00:00`, no zone): never UTC.
 */
import { api } from '@/core/api'
import { FV_REACH_KEY, readFieldVisitAccess } from '@/core/field-visits/access'
import { PHOTO_CONTENT_TYPE } from '@/core/field-visits/photo'
import type {
  FvActivity,
  FvActivityType,
  FvChecklistChange,
  FvChecklistImportResult,
  FvChecklistVersion,
  FvChecklistView,
  FvNotVisitedArea,
  FvOpenPoint,
  FvPhotoFiled,
  FvPlanCopyResult,
  FvPlanDone,
  FvPlanDoneCount,
  FvScoreBy,
  FvScores,
  FvStoreHistory,
  FvVisit,
} from '@/core/models/field-visits'

export const DESK_KEYS = {
  reach: FV_REACH_KEY,
  planDone: (visitor: string, month: string) => ['field-visits', 'plan-done', visitor, month] as const,
  visitors: (month: string) => ['field-visits', 'plan-visitors', month] as const,
  activities: (visitor: string, month: string) => ['field-visits', 'activities', visitor, month] as const,
  activityTypes: ['field-visits', 'activity-types'] as const,
  notVisited: (area: string) => ['field-visits', 'not-visited', area] as const,
  scores: (q: ScoresQuery) => ['field-visits', 'scores', q.by, q.from, q.to, q.area] as const,
  history: (store: string, from: string, to: string) => ['field-visits', 'history', store, from, to] as const,
  storePoints: (store: string) => ['field-visits', 'store-points', store] as const,
  areaPoints: (area: string, order: string) => ['field-visits', 'area-points', area, order] as const,
  visit: (visitId: string) => ['field-visits', 'visit', visitId] as const,
  checklist: ['field-visits', 'checklist'] as const,
  checklistVersion: (versionId: string) => ['field-visits', 'checklist', 'version', versionId] as const,
}

export interface ScoresQuery {
  by: FvScoreBy
  /** `yyyy-MM-dd`; '' = the server's default (the 90 days to today). */
  from: string
  to: string
  area: string
}

const BASE = 'FieldVisits'
const id = encodeURIComponent
/** A local calendar day as the server binds it: the wall clock's midnight, no zone. */
const dayParam = (day: string) => `${day.slice(0, 10)}T00:00:00`
const list = <T>(rows: T[] | null | undefined): T[] => rows ?? []

export const deskApi = {
  reach: readFieldVisitAccess,

  /** `GET FieldVisits/Plan/Done?visitor=&month=` (Visit or View): a visitor's month planned against done ('' = mine). */
  async planDone(visitor: string, month: string): Promise<FvPlanDone> {
    const d = await api.get<Partial<FvPlanDone> | null>(`${BASE}/Plan/Done`, { visitor, month })
    return {
      visitor: d?.visitor ?? '',
      month: d?.month ?? month,
      planned: d?.planned ?? 0,
      done: list(d?.done),
      notVisited: list(d?.notVisited),
      ahead: list(d?.ahead),
      unplanned: list(d?.unplanned),
    }
  },

  /** `GET FieldVisits/Plan/Visitors?month=`: planned against done in numbers, for each visitor the caller reads. */
  async visitors(month: string): Promise<FvPlanDoneCount[]> {
    return list(await api.get<FvPlanDoneCount[] | null>(`${BASE}/Plan/Visitors`, { month }))
  },

  /** `POST FieldVisits/Plan` (Visit): plan one of my stores on a day. */
  addPlan(day: string, store: string): Promise<unknown> {
    return api.post(`${BASE}/Plan`, { day: dayParam(day), store })
  },

  /** `DELETE FieldVisits/Plan/{planId}` (Visit): a row of my plan, today or later. */
  removePlan(planId: string): Promise<unknown> {
    return api.del(`${BASE}/Plan/${id(planId)}`)
  },

  /** `POST FieldVisits/Plan/Copy` (Visit): my month `from` into `to`, keeping the n-th weekday. */
  async copyPlan(from: string, to: string): Promise<FvPlanCopyResult> {
    const r = await api.post<Partial<FvPlanCopyResult> | null>(`${BASE}/Plan/Copy`, { from, to })
    return { added: r?.added ?? 0, alreadyPlanned: r?.alreadyPlanned ?? 0, dropped: list(r?.dropped) }
  },

  async activities(visitor: string, month: string): Promise<FvActivity[]> {
    return list(await api.get<FvActivity[] | null>(`${BASE}/Activities`, { visitor, month }))
  },

  async activityTypes(): Promise<FvActivityType[]> {
    return list(await api.get<FvActivityType[] | null>(`${BASE}/ActivityTypes`))
  },

  addActivity(a: { day: string; typeCode: string; hours: number; note: string }): Promise<FvActivity> {
    return api.post<FvActivity>(`${BASE}/Activities`, { ...a, day: dayParam(a.day) })
  },

  removeActivity(activityId: string): Promise<unknown> {
    return api.del(`${BASE}/Activities/${id(activityId)}`)
  },

  /** `GET FieldVisits/NotVisited?area=`: my stores with no visit in the set days, by area. */
  async notVisited(area: string): Promise<FvNotVisitedArea[]> {
    return list(await api.get<FvNotVisitedArea[] | null>(`${BASE}/NotVisited`, { area }))
  },

  /** `GET FieldVisits/Scores?by=&from=&to=&area=` (View). */
  scores(q: ScoresQuery): Promise<FvScores> {
    return api.get<FvScores>(`${BASE}/Scores`, { by: q.by, from: q.from, to: q.to, area: q.area })
  },

  /** `GET FieldVisits/Stores/{store}/History?from=&to=` (View; `FV-STORE` outside the reader's reach). */
  history(store: string, q: { from: string; to: string }): Promise<FvStoreHistory> {
    return api.get<FvStoreHistory>(`${BASE}/Stores/${id(store)}/History`, { from: q.from, to: q.to })
  },

  /** `GET FieldVisits/OpenPoints?store=` (View): the store's open points, the oldest first. */
  async storePoints(store: string): Promise<FvOpenPoint[]> {
    return list(await api.get<FvOpenPoint[] | null>(`${BASE}/OpenPoints`, { store }))
  },

  /** `GET FieldVisits/OpenPoints/Area?area=&order=age|visits` (View). */
  async areaPoints(area: string, order: 'age' | 'visits'): Promise<FvOpenPoint[]> {
    return list(await api.get<FvOpenPoint[] | null>(`${BASE}/OpenPoints/Area`, { area, order }))
  },

  /** `POST FieldVisits/OpenPoints/{pointId}/Photo` (View): the store's "done" photo, already resized. */
  pointPhoto(pointId: string, p: { file: Blob; fileName: string; clientRequestId: string }): Promise<FvPhotoFiled> {
    const form = new FormData()
    form.append('file', new File([p.file], p.fileName, { type: PHOTO_CONTENT_TYPE }))
    form.append('itemKey', '')
    form.append('clientRequestId', p.clientRequestId)
    return api.upload<FvPhotoFiled>(`${BASE}/OpenPoints/${id(pointId)}/Photo`, form)
  },

  /** `POST FieldVisits/OpenPoints/{pointId}/Done` (View): the store marks it done; only a visit closes it. */
  pointDone(pointId: string, note: string, photoId: string): Promise<FvOpenPoint> {
    return api.post<FvOpenPoint>(`${BASE}/OpenPoints/${id(pointId)}/Done`, { note, photoId })
  },

  /** `GET FieldVisits/{visitId}`: one visit, read (a reader of its store). */
  visit(visitId: string): Promise<FvVisit> {
    return api.get<FvVisit>(`${BASE}/${id(visitId)}`)
  },

  /** `GET FieldVisitsChecklist` (FieldVisitsChecklist/02). */
  async checklist(): Promise<FvChecklistView> {
    const c = await api.get<Partial<FvChecklistView> | null>('FieldVisitsChecklist')
    return { version: c?.version ?? null, versions: list(c?.versions) }
  },

  checklistVersion(versionId: string): Promise<FvChecklistVersion> {
    return api.get<FvChecklistVersion>(`FieldVisitsChecklist/Versions/${id(versionId)}`)
  },

  /** `POST FieldVisitsChecklist/Changes`: one change → one new version (answered); `FV-CL-STALE` when the base is old. */
  change(change: FvChecklistChange): Promise<FvChecklistVersion> {
    return api.post<FvChecklistVersion>('FieldVisitsChecklist/Changes', change)
  },

  /** `POST FieldVisitsChecklist/Import` (multipart `file`, 2 MB). */
  importChecklist(file: File): Promise<FvChecklistImportResult> {
    const form = new FormData()
    form.append('file', file)
    return api.upload<FvChecklistImportResult>('FieldVisitsChecklist/Import', form)
  },
}

/**
 * The visit's doors on SIS.Api (BackOffice spec 4966; tickets 4967, 4969, 4970, 4971), cookie-only and absent (404) unless
 * `FieldVisits:Enabled` = X. Every write answers the whole visit, so the page puts the answer straight into its cache.
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import { FV_REACH_KEY, readFieldVisitAccess } from '@/core/field-visits/access'
import type { FvPhotoFiled, FvPlanRow, FvStaffLine, FvStore, FvVisit } from '@/core/models/field-visits'
import { photoForm } from '@/core/field-visits/photo'

export const FV_KEYS = {
  reach: FV_REACH_KEY,
  stores: ['field-visits', 'stores'] as const,
  plan: (month: string) => ['field-visits', 'plan', month] as const,
  visit: (visitId: string) => ['field-visits', 'visit', visitId] as const,
}

const BASE = 'FieldVisits'
const one = (visitId: string) => `${BASE}/${encodeURIComponent(visitId)}`

export const fvApi = {
  reach: readFieldVisitAccess,

  /** `GET FieldVisits/Stores` (Visit): the stores the visitor may start a visit at today, each with their open visit there. */
  async stores(): Promise<FvStore[]> {
    return (await api.get<FvStore[] | null>(`${BASE}/Stores`)) ?? []
  },

  /** `GET FieldVisits/Plan?month=yyyy-MM` (ticket 4971): the caller's own plan of the month. */
  async plan(month: string): Promise<FvPlanRow[]> {
    return (await api.get<FvPlanRow[] | null>(`${BASE}/Plan`, { month })) ?? []
  },

  /** `POST FieldVisits` (Visit): start a visit; answers it, with the store's open points. */
  start(store: string, objective: string): Promise<FvVisit> {
    return api.post<FvVisit>(BASE, { store, objective })
  },

  get(visitId: string): Promise<FvVisit> {
    return api.get<FvVisit>(one(visitId))
  },

  /** `PUT FieldVisits/{visitId}/Answers/{itemKey}`: one answer; `score: null` takes back an optional item's. */
  answer(visitId: string, itemKey: string, score: number | null, finding: string): Promise<FvVisit> {
    return api.put<FvVisit>(`${one(visitId)}/Answers/${encodeURIComponent(itemKey)}`, { score, finding })
  },

  /** `PUT FieldVisits/{visitId}/Staff` (ticket 4969): who was on duty, by job. */
  staff(visitId: string, staff: FvStaffLine[]): Promise<FvVisit> {
    return api.put<FvVisit>(`${one(visitId)}/Staff`, staff)
  },

  /** `PUT FieldVisits/{visitId}` (ticket 4969): the objective and the notes. */
  words(visitId: string, objective: string, notes: string): Promise<FvVisit> {
    return api.put<FvVisit>(one(visitId), { objective, notes })
  },

  /** `POST FieldVisits/{visitId}/Photos` (ticket 4969): one photo, already resized (`./photo`). */
  photo(visitId: string, p: { file: Blob; fileName: string; itemKey: string; clientRequestId: string }): Promise<FvPhotoFiled> {
    return api.upload<FvPhotoFiled>(`${one(visitId)}/Photos`, photoForm(p))
  },

  /** `POST FieldVisits/{visitId}/End`: refused `FV-COMPULSORY` while a compulsory item is unanswered; answers the visit. */
  end(visitId: string, notes: string): Promise<FvVisit> {
    return api.post<FvVisit>(`${one(visitId)}/End`, { notes })
  },
}

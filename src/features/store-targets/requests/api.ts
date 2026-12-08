/**
 * Store target change requests' doors (BackOffice spec 4974, ticket 4978): SIS.Api's `StoreTargetRequests*`, cookie-only.
 * Absent (404) unless `StoreTargets:Enabled` = X — the pages read a 404 from `Access` as "switched off". A request is raised
 * as a draft, its files go through the attachment register (`AttachmentWeb/Upload`, owner kind = category
 * `STORE_TARGET_REQ`, key = the request id), then it is submitted; the submit refuses a reason that needs a file without one
 * (STT-305). Approve / Refuse are the step owed to the caller; Decline is the target owner's (`StoreTargets:02`).
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import { attachmentsApi } from '@/core/attachments/api'
import { attachmentUploadForm, type AttachmentTarget } from '@/core/attachments/upload'
import { ST_ATTACHMENT_CATEGORY, ST_ATTACHMENT_KIND, type StAccess, type StRaiseBody, type StReason, type StReasonBody, type StRequest } from '@/core/models/store-targets'
import { mintRequestId } from '@/core/util/request-id'

export const ST_KEY = ['store-target-requests'] as const
export const ST_KEYS = {
  access: [...ST_KEY, 'access'] as const,
  reasons: (all: boolean) => [...ST_KEY, 'reasons', all] as const,
  list: (q: StListQuery) => [...ST_KEY, 'list', q] as const,
  one: (requestId: string) => [...ST_KEY, 'request', requestId] as const,
}

/** A list's cut; unset parts are dropped by `@/core/api`. */
export type StListQuery = {
  state?: string
  store?: string
  month?: string
  awaitingMe?: boolean
}

const BASE = 'StoreTargetRequests'
const one = (requestId: string) => `${BASE}/${encodeURIComponent(requestId)}`

/** Where a request's files are filed: the request id is the owner key. */
export const stAttachmentTarget = (requestId: string): AttachmentTarget => ({
  ownerKind: ST_ATTACHMENT_CATEGORY,
  ownerKey: requestId,
  category: ST_ATTACHMENT_CATEGORY,
  kind: ST_ATTACHMENT_KIND,
})

export const stApi = {
  /** `GET StoreTargetRequests/Access` → the reader's grants and the STORES they reach (data the permissions answer lacks). */
  async reach(): Promise<StAccess> {
    const a = await api.get<Partial<StAccess> | null>('StoreTargetRequests/Access')
    return {
      canRaise: a?.canRaise ?? false,
      canApprove: a?.canApprove ?? false,
      canView: a?.canView ?? false,
      canViewAll: a?.canViewAll ?? false,
      canAnswer: a?.canAnswer ?? false,
      stores: a?.stores ?? [],
    }
  },

  /** `GET StoreTargetRequests/Reasons[?all=true]` → the active reasons in order; `all` (the owner's) adds the retired. */
  async reasons(all = false): Promise<StReason[]> {
    return (await api.get<StReason[] | null>(`${BASE}/Reasons`, all ? { all: true } : undefined)) ?? []
  },

  /** `POST StoreTargetRequests/Reasons` (`StoreTargets:02`) → a reason added (a new or blank code) or changed (a known code). */
  saveReason(body: StReasonBody): Promise<StReason> {
    return api.post<StReason>(`${BASE}/Reasons`, body)
  },

  /** `GET StoreTargetRequests?state=&store=&month=&awaitingMe=` → newest first (≤ 500), without events. */
  async list(query: StListQuery): Promise<StRequest[]> {
    return ((await api.get<StRequest[] | null>(BASE, query)) ?? []).map(withEvents)
  },

  /** `GET StoreTargetRequests/{id}` → the request with its events and who its step waits for today. */
  async get(requestId: string): Promise<StRequest> {
    return withEvents(await api.get<StRequest>(one(requestId)))
  },

  /** `POST StoreTargetRequests` → a draft for one of the reader's stores. */
  async raise(body: StRaiseBody): Promise<StRequest> {
    return withEvents(await api.post<StRequest>(BASE, body))
  },

  /** `POST AttachmentWeb/Upload` → one file filed on the request (one call per file, a new idempotency key each). */
  async file(requestId: string, file: File): Promise<void> {
    await attachmentsApi.upload(attachmentUploadForm({ clientRequestId: mintRequestId(), file }, stAttachmentTarget(requestId)))
  },

  /** `POST …/{id}/Submit` → to the chain's first step (refused, STT-305, when its reason needs a file and none is stored). */
  async submit(requestId: string): Promise<StRequest> {
    return withEvents(await api.post<StRequest>(`${one(requestId)}/Submit`, {}))
  },

  /** `POST …/{id}/Approve` → the next step, or the target owner; the note is optional. */
  async approve(requestId: string, note: string): Promise<StRequest> {
    return withEvents(await api.post<StRequest>(`${one(requestId)}/Approve`, { note }))
  },

  /** `POST …/{id}/Refuse` → closed, the store told; the note is required (STT-308). */
  async refuse(requestId: string, note: string): Promise<StRequest> {
    return withEvents(await api.post<StRequest>(`${one(requestId)}/Refuse`, { note }))
  },

  /** `POST …/{id}/Decline` (`StoreTargets:02`) → the target owner declines, with the reason (required). */
  async decline(requestId: string, note: string): Promise<StRequest> {
    return withEvents(await api.post<StRequest>(`${one(requestId)}/Decline`, { note }))
  },
}

/** The list sends no events and no people when none: never missing on the page. */
function withEvents(r: StRequest): StRequest {
  return { ...r, events: r.events ?? [], waitingFor: r.waitingFor ?? [], stepLevels: r.stepLevels ?? [] }
}

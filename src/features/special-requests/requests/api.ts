/**
 * The store's special-request doors (BackOffice spec 4780; tickets 4781, 4782, 4786): SIS.Api's `SpecialRequests*`,
 * cookie-only. Absent (404) unless `SpecialRequests:Enabled` = X — the page reads a 404 from `Access` as "switched off".
 * Raise, Items, Answer, HandOver and Cancel need `SpecialRequests:01` and a store of the reader's; the reads admit Raise or
 * ViewAll. Documents go through the attachment register (`AttachmentWeb/Upload`, decision O12), never through these doors.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { AttachmentTarget } from '@/core/attachments/upload'
import type { SrAccess, SrItemSearch, SrRaiseBody, SrRequest } from '@/core/models/special-requests'

export const SR_KEY = ['special-requests'] as const
export const SR_KEYS = {
  access: [...SR_KEY, 'access'] as const,
  list: (store: string, state: string) => [...SR_KEY, 'list', store, state] as const,
  one: (requestId: string) => [...SR_KEY, 'request', requestId] as const,
  items: (q: string) => [...SR_KEY, 'items', q] as const,
}

const BASE = 'SpecialRequests'
const one = (requestId: string) => `${BASE}/${encodeURIComponent(requestId)}`

/** The attachment rail of a request's documents (BackOffice 4782): owner kind = category = `SPECIAL_REQUEST`. */
export const SR_ATTACHMENT_CATEGORY = 'SPECIAL_REQUEST'

/** Where a request's documents are filed: the request id is the owner key; a prescription, an insurance card or an ID. */
export const srAttachmentTarget = (requestId: string): AttachmentTarget => ({
  ownerKind: SR_ATTACHMENT_CATEGORY,
  ownerKey: requestId,
  category: SR_ATTACHMENT_CATEGORY,
  kind: 'PRESCRIPTION',
})

export const srApi = {
  /**
   * `GET SpecialRequests/Access` → the reader's grants and the STORES they raise for (data the permissions answer does not
   * carry; the menu reads that answer). 404 = the server's switch is off.
   */
  async reach(): Promise<SrAccess> {
    const a = await api.get<Partial<SrAccess> | null>('SpecialRequests/Access')
    return {
      canRaise: a?.canRaise ?? false,
      canViewAll: a?.canViewAll ?? false,
      canListInsurance: a?.canListInsurance ?? false,
      canAnswerInsurance: a?.canAnswerInsurance ?? false,
      canListPurchasing: a?.canListPurchasing ?? false,
      canAnswerPurchasing: a?.canAnswerPurchasing ?? false,
      stores: a?.stores ?? [],
    }
  },

  /** `GET SpecialRequests?store=&state=` → newest first (≤ 500); '' = every store the reader sees, every state. */
  async list(query: { store: string; state: string }): Promise<SrRequest[]> {
    return (await api.get<SrRequest[] | null>(BASE, query)) ?? []
  },

  /** `GET SpecialRequests/{id}` → the request with its lines and events (read fresh: stock, answers, arrival). */
  get(requestId: string): Promise<SrRequest> {
    return api.get<SrRequest>(one(requestId))
  },

  /** `POST SpecialRequests` → the request as raised (a cash one already answered from the warehouse's stock). */
  raise(body: SrRaiseBody): Promise<SrRequest> {
    return api.post<SrRequest>(BASE, body)
  },

  /** `GET SpecialRequests/Items?q=` → at most 20 items (number, words, barcode); under 3 characters is refused. */
  async items(q: string): Promise<SrItemSearch> {
    const a = await api.get<Partial<SrItemSearch> | null>(`${BASE}/Items`, { q })
    return { limited: a?.limited ?? false, rows: a?.rows ?? [] }
  },

  /** `POST …/{id}/Answer` → the store's answer to a request the insurance team sent back (a note, or a document filed since). */
  answer(requestId: string, note: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${one(requestId)}/Answer`, { note })
  },

  /** `POST …/{id}/HandOver` → the till receipt that sold it; `lineId` '' = every waiting line the receipt holds. */
  handOver(requestId: string, body: { trxNumber: string; lineId: string }): Promise<SrRequest> {
    return api.post<SrRequest>(`${one(requestId)}/HandOver`, body)
  },

  /** `POST …/{id}/Cancel` → cancelled, with the store's reason (before any line is on the way). */
  cancel(requestId: string, reason: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${one(requestId)}/Cancel`, { reason })
  },
}

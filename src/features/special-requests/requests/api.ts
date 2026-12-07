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
import type { SrAccess, SrInsuranceItem, SrItemSearch, SrNotCollectedLine, SrPurchasingItem, SrRaiseBody, SrReason, SrRequest } from '@/core/models/special-requests'

export const SR_KEY = ['special-requests'] as const
export const SR_KEYS = {
  access: [...SR_KEY, 'access'] as const,
  list: (store: string, state: string) => [...SR_KEY, 'list', store, state] as const,
  one: (requestId: string) => [...SR_KEY, 'request', requestId] as const,
  items: (q: string) => [...SR_KEY, 'items', q] as const,
  // oms 1048: under `list` too, so every answer that invalidates the lists reads these again.
  all: (q: SrListQuery) => [...SR_KEY, 'list', 'all', q] as const,
  insurance: (state: string) => [...SR_KEY, 'list', 'insurance', state] as const,
  purchasing: [...SR_KEY, 'list', 'purchasing'] as const,
  insuranceReasons: [...SR_KEY, 'reasons', 'insurance'] as const,
  purchasingReasons: [...SR_KEY, 'reasons', 'purchasing'] as const,
  // Review R6: under `list` too - a hand-over or an answer reads it again.
  notCollected: (store: string, days: number) => [...SR_KEY, 'list', 'not-collected', store, days] as const,
}

/** A list's query (`@/core/special-requests/lists` `serverQueryOf`); unset parts are dropped by `@/core/api`. */
export type SrListQuery = {
  store: string
  state: string
  item?: string
  minAgeDays?: number
  overdue?: boolean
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

  /**
   * `GET SpecialRequests?store=&state=&item=&minAgeDays=&overdue=` → newest first (≤ 500); '' = every store the reader sees,
   * every state (4787 added the item, age and overdue filters).
   */
  async list(query: SrListQuery): Promise<SrRequest[]> {
    return (await api.get<SrRequest[] | null>(BASE, query)) ?? []
  },

  /**
   * `GET SpecialRequests/NotCollected?store=&days=` (Raise on the store or ViewAll; review R6) → the lines not collected in the last
   * `days` days (0 = the server's 30), newest first; '' = every store the reader sees.
   */
  async notCollected(store: string, days: number): Promise<SrNotCollectedLine[]> {
    return (await api.get<SrNotCollectedLine[] | null>(`${BASE}/NotCollected`, { store, days })) ?? []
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

  /**
   * `POST …/{id}/Arrived` (BackOffice 4789) → a line moved over from BusinessMonitor already shipped there, confirmed arrived by
   * the store (once; `lineId` '' = every such line).
   */
  arrived(requestId: string, lineId: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${one(requestId)}/Arrived`, { lineId })
  },

  /** `POST …/{id}/Cancel` → cancelled, with the store's reason (before any line is on the way). */
  cancel(requestId: string, reason: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${one(requestId)}/Cancel`, { reason })
  },
}

const INSURANCE = 'SpecialRequestsInsurance'
const PURCHASING = 'SpecialRequestsPurchasing'
const insuranceOne = (requestId: string) => `${INSURANCE}/${encodeURIComponent(requestId)}`
const purchasingLine = (lineId: string) => `${PURCHASING}/Lines/${encodeURIComponent(lineId)}`

/**
 * oms 1048 — the lists' doors (BackOffice 4782 insurance, 4784 purchasing, 4787 all requests), each behind its own grant;
 * every answer returns the request as the server read it after the change.
 */
export const srListsApi = {
  /** `GET SpecialRequests/All?…` (`SpecialRequests:03`) → every store's requests, newest first (≤ 500), with age and overdue. */
  async all(query: SrListQuery): Promise<SrRequest[]> {
    return (await api.get<SrRequest[] | null>(`${BASE}/All`, query)) ?? []
  },

  /** `GET SpecialRequestsInsurance?state=Insurance|WaitingForStore` (`:03`) → oldest first, with the wait. */
  async insurance(state: string): Promise<SrInsuranceItem[]> {
    return (await api.get<SrInsuranceItem[] | null>(INSURANCE, { state })) ?? []
  },

  /** `GET SpecialRequestsInsurance/Reasons` → the refusal reasons (code, English, Arabic, whether it needs words). */
  async insuranceReasons(): Promise<SrReason[]> {
    return (await api.get<SrReason[] | null>(`${INSURANCE}/Reasons`)) ?? []
  },

  /** `POST …/{id}/Approve` (`:02`) → to supply; the stock answer takes its lines. */
  approve(requestId: string, note: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${insuranceOne(requestId)}/Approve`, { reason: '', note })
  },

  /** `POST …/{id}/SendBack` (`:02`) → to the store, with what is missing (required). */
  sendBack(requestId: string, note: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${insuranceOne(requestId)}/SendBack`, { reason: '', note })
  },

  /** `POST …/{id}/Refuse` (`:02`) → closed, every open line refused; a reason of the list (OTHER with words). */
  refuseInsurance(requestId: string, reason: string, note: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${insuranceOne(requestId)}/Refuse`, { reason, note })
  },

  /** `GET SpecialRequestsPurchasing` (`:03`) → every store's lines waiting for stock, with what is on order. */
  async purchasing(): Promise<SrPurchasingItem[]> {
    return (await api.get<SrPurchasingItem[] | null>(PURCHASING)) ?? []
  },

  /** `GET SpecialRequestsPurchasing/Reasons`. */
  async purchasingReasons(): Promise<SrReason[]> {
    return (await api.get<SrReason[] | null>(`${PURCHASING}/Reasons`)) ?? []
  },

  /** `POST …/Lines/{lineId}/Expect` (`:02`) → the day purchasing expects the item (today to a year ahead): not a promise. */
  expect(lineId: string, expectedOn: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${purchasingLine(lineId)}/Expect`, { expectedOn })
  },

  /** `POST …/Lines/{lineId}/Refuse` (`:02`) → the line refused with a reason of the list (OTHER with words). */
  refuseLine(lineId: string, reason: string, note: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${purchasingLine(lineId)}/Refuse`, { reason, note })
  },

  /** `POST …/Lines/{lineId}/Code` (`:02`) → a described line given its item; the stock answer takes it at once. */
  code(lineId: string, item: string): Promise<SrRequest> {
    return api.post<SrRequest>(`${purchasingLine(lineId)}/Code`, { item })
  },
}

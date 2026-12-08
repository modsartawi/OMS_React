/**
 * Insurance invoice cancellation's doors (BackOffice spec 4960; tickets 4961-4964): SIS.Api's `InsuranceCancellation*`,
 * cookie-only. Absent (404) unless `InsuranceCancellation:Enabled` = X — the pages read a 404 from `Access` as "switched
 * off". The store's doors need `InsuranceCancellation:01` and one of the reader's stores; the team's `:02`; the reads admit
 * 01, 02 or 03; the reasons' maintenance `InsuranceCancellationReasons:02`. Files go through the attachment register
 * (`AttachmentWeb/*`, owner kind and category `INSURANCE_CANCEL`), never through these doors.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 */
import { api } from '@/core/api'
import type { AttachmentTarget } from '@/core/attachments/upload'
import {
  IC_ATTACHMENT_CATEGORY,
  IC_ATTACHMENT_KIND,
  type IcAccess,
  type IcFigures,
  type IcInvoice,
  type IcRaiseBody,
  type IcReason,
  type IcReasonCommand,
  type IcReasonEntry,
  type IcReasonList,
  type IcRequest,
  type IcTeamFilter,
  type IcTeamList,
} from './wire'

export const IC_KEY = ['insurance-cancellation'] as const
export const IC_KEYS = {
  access: [...IC_KEY, 'access'] as const,
  list: (store: string, state: string) => [...IC_KEY, 'list', store, state] as const,
  team: (f: IcTeamFilter) => [...IC_KEY, 'list', 'team', f] as const,
  one: (requestId: string) => [...IC_KEY, 'request', requestId] as const,
  invoices: (q: { store: string; number?: string; day?: string }) => [...IC_KEY, 'invoices', q] as const,
  reasons: (kind: IcReasonList) => [...IC_KEY, 'reasons', kind] as const,
  reasonEntries: (kind: IcReasonList) => [...IC_KEY, 'reason-entries', kind] as const,
  figures: (from: string, to: string) => [...IC_KEY, 'figures', from, to] as const,
}

const BASE = 'InsuranceCancellation'
const REASONS = 'InsuranceCancellationReasons'
const one = (requestId: string) => `${BASE}/${encodeURIComponent(requestId)}`

/** Where a request's papers are filed: the request id is the owner key; "the corrected data or the return". */
export const icAttachmentTarget = (requestId: string): AttachmentTarget => ({
  ownerKind: IC_ATTACHMENT_CATEGORY,
  ownerKey: requestId,
  category: IC_ATTACHMENT_CATEGORY,
  kind: IC_ATTACHMENT_KIND,
})

export const icApi = {
  /** `GET InsuranceCancellation/Access` → the reader's grants and the STORES they raise for (data the permissions answer lacks). */
  async reach(): Promise<IcAccess> {
    const a = await api.get<Partial<IcAccess> | null>('InsuranceCancellation/Access')
    return { canRaise: a?.canRaise ?? false, canAnswer: a?.canAnswer ?? false, canViewAll: a?.canViewAll ?? false, stores: a?.stores ?? [] }
  },

  /** `GET …/Invoices?store=&number=&day=` → the store's insurance invoices by number, or of one day; each says if one waits. */
  async invoices(q: { store: string; number?: string; day?: string }): Promise<IcInvoice[]> {
    return (await api.get<IcInvoice[] | null>(`${BASE}/Invoices`, q)) ?? []
  },

  /** `POST InsuranceCancellation` → the request as raised (Waiting). */
  raise(body: IcRaiseBody): Promise<IcRequest> {
    return api.post<IcRequest>(BASE, body)
  },

  /** `POST …/{id}/Withdraw` → withdrawn by the store, before an answer. */
  withdraw(requestId: string, note: string): Promise<IcRequest> {
    return api.post<IcRequest>(`${one(requestId)}/Withdraw`, { note })
  },

  /** `GET …/{id}` → one request with its events, the invoice's lines and its returns. */
  get(requestId: string): Promise<IcRequest> {
    return api.get<IcRequest>(one(requestId))
  },

  /** `GET InsuranceCancellation?store=&state=` → newest first; '' = every store the reader reads, every state. */
  async list(store: string, state: string): Promise<IcRequest[]> {
    return (await api.get<IcRequest[] | null>(BASE, { store, state })) ?? []
  },

  /** `GET …/Reasons?kind=` → a list's active reasons, English and Arabic, in their order. */
  async reasons(kind: IcReasonList): Promise<IcReason[]> {
    return (await api.get<IcReason[] | null>(`${BASE}/Reasons`, { kind })) ?? []
  },

  /** `GET …/Team?payer=&reason=&store=&overdue=` (`:02`) → the waiting requests oldest first, the waiting and overdue counts. */
  async team(f: IcTeamFilter): Promise<IcTeamList> {
    const a = await api.get<Partial<IcTeamList> | null>(`${BASE}/Team`, { payer: f.payer, reason: f.reason, store: f.store, overdue: f.overdue ? true : undefined })
    return { requests: a?.requests ?? [], waiting: a?.waiting ?? 0, overdue: a?.overdue ?? 0, payers: a?.payers ?? [] }
  },

  /** `POST …/{id}/Execute` (`:02`) → executed, an optional note; the store is told. */
  execute(requestId: string, note: string): Promise<IcRequest> {
    return api.post<IcRequest>(`${one(requestId)}/Execute`, { note })
  },

  /** `POST …/{id}/Reject` (`:02`) → rejected with a reason of the REJECTION list (OTHER with a note). */
  reject(requestId: string, reasonCode: string, note: string): Promise<IcRequest> {
    return api.post<IcRequest>(`${one(requestId)}/Reject`, { reasonCode, note })
  },

  /** `GET …/Figures?from=&to=` → by reason, payer, store, area and week ('' = the server's last 90 days). */
  figures(from: string, to: string): Promise<IcFigures> {
    return api.get<IcFigures>(`${BASE}/Figures`, { from, to })
  },

  /** `GET InsuranceCancellationReasons?kind=` (`InsuranceCancellationReasons:02`) → retired reasons included. */
  async reasonEntries(kind: IcReasonList): Promise<IcReasonEntry[]> {
    return (await api.get<IcReasonEntry[] | null>(REASONS, { kind })) ?? []
  },

  /** `POST InsuranceCancellationReasons` → the reason added. */
  addReason(command: IcReasonCommand): Promise<IcReasonEntry> {
    return api.post<IcReasonEntry>(REASONS, command)
  },

  /** `PUT InsuranceCancellationReasons/{kind}/{code}` → renamed, reordered, retired or brought back (a missing field is kept). */
  changeReason(kind: string, code: string, change: IcReasonCommand): Promise<IcReasonEntry> {
    return api.put<IcReasonEntry>(`${REASONS}/${encodeURIComponent(kind)}/${encodeURIComponent(code)}`, change)
  },
}

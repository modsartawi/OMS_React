/**
 * Insurance invoice cancellation's wire shapes (BackOffice spec 4960; tickets 4961-4964), as SIS.Api's
 * `InsuranceCancellation*` doors send them (camelCase of `Sartawi.Retail.Data/Modules/InsuranceCancellation`). A server
 * date is a local wall-clock stamp (`2026-12-01T09:00:00`; none = `0001-01-01T00:00:00`).
 */

/** `IcStates`. */
export const IC_STATES = ['Waiting', 'Executed', 'Rejected', 'Withdrawn'] as const
export type IcState = (typeof IC_STATES)[number]

/** `IcEventKinds`. */
export const IC_EVENT_KINDS = ['Raised', 'Withdrawn', 'Executed', 'Rejected', 'Imported'] as const

/** `IcReasonLists`. */
export const IC_REASON_LISTS = ['REQUEST', 'REJECTION'] as const
export type IcReasonList = (typeof IC_REASON_LISTS)[number]

/** The attachment rail of a request's files (ticket 4963): owner kind = category = `INSURANCE_CANCEL`, key = the request id. */
export const IC_ATTACHMENT_CATEGORY = 'INSURANCE_CANCEL'
/** The kind a file is filed under: "the corrected data or the return" (4963 O4). */
export const IC_ATTACHMENT_KIND = 'CORRECTION'

/** `GET InsuranceCancellation/Access`. */
export interface IcAccess {
  canRaise: boolean
  canAnswer: boolean
  canViewAll: boolean
  /** The stores the reader raises for (demand planning's store-user list, or their seat). */
  stores: string[]
}

/** `IcInvoiceView`: one insurance invoice of a store, as the picker shows it. */
export interface IcInvoice {
  store: string
  machine: string
  trxNumber: string
  day: string
  closedAt: string
  payerCode: string
  payerName: string
  amount: number
  patientShare: number
  insuranceShare: number
  currency: string
  hasOpenRequest: boolean
}

/** `IcReasonView`: a reason as a picker reads it (active only). */
export interface IcReason {
  listKind: string
  code: string
  nameEn: string
  nameAr: string
  isActive: boolean
  sortOrder: number
  needsNote: boolean
}

/** `IcReasonEntry`: a reason on the maintenance list (retired ones too). */
export interface IcReasonEntry extends IcReason {
  mayRetire: boolean
  updatedBy: string
  updatedTime: string
}

/** `IcReasonCommand`: add (every field) or change (a missing field is kept; kind and code come from the route). */
export interface IcReasonCommand {
  kind?: string
  code?: string
  nameEn?: string
  nameAr?: string
  sortOrder?: number
  isActive?: boolean
}

export interface IcEvent {
  kind: string
  fromState: string
  toState: string
  note: string
  by: string
  time: string
}

export interface IcInvoiceLine {
  lineNumber: number
  item: string
  description: string
  qty: number
  amount: number
}

export interface IcReturn {
  trxNumber: string
  day: string
  amount: number
}

/** `IcRequestView`. Lines, returns and events are filled by the read of ONE request; a list carries them empty. */
export interface IcRequest {
  requestId: string
  store: string
  machine: string
  trxNumber: string
  invoiceDay: string
  payerCode: string
  payerName: string
  amount: number
  patientShare: number
  insuranceShare: number
  currency: string
  reasonCode: string
  reasonNameEn: string
  reasonNameAr: string
  note: string
  state: string
  raisedBy: string
  raisedTime: string
  dueTime: string
  /** Whole hours since the raise while it waits; until its answer or withdrawal after. */
  ageHours: number
  /** Still waiting after `dueTime`. */
  overdue: boolean
  answeredBy: string
  answeredTime: string
  /** BusinessMonitor's number, on a request brought over by the import (4964). */
  oldNumber: string
  rejectionCode: string
  rejectionNameEn: string
  rejectionNameAr: string
  answerNote: string
  lines: IcInvoiceLine[]
  returns: IcReturn[]
  /** Head office's sales could not be read just now: lines and returns are empty for that reason. */
  invoiceFactsUnread: boolean
  returnExists: boolean
  events: IcEvent[]
}

/** `POST InsuranceCancellation`. */
export interface IcRaiseBody {
  store: string
  trxNumber: string
  /** `yyyy-MM-dd`, optional: only narrows the read. */
  day?: string
  reasonCode: string
  note: string
}

export interface IcTeamPayer {
  code: string
  name: string
  waiting: number
}

/** `GET InsuranceCancellation/Team`: waiting requests oldest first (≤ 2,000), and the two whole counts. */
export interface IcTeamList {
  requests: IcRequest[]
  waiting: number
  overdue: number
  payers: IcTeamPayer[]
}

export interface IcTeamFilter {
  payer: string
  reason: string
  store: string
  overdue: boolean
}

/** `IcFigureRow`. */
export interface IcFigureRow {
  key: string
  label: string
  labelAr: string
  requests: number
  executed: number
  rejected: number
  withdrawn: number
  waiting: number
  overdue: number
  avgHours: number | null
  p90Hours: number | null
}

/** `IcFigures`. */
export interface IcFigures {
  from: string
  to: string
  readAt: string
  totals: IcFigureRow
  byReason: IcFigureRow[]
  byPayer: IcFigureRow[]
  byStore: IcFigureRow[]
  byArea: IcFigureRow[]
  byWeek: IcFigureRow[]
}

export const IC_FIGURE_GROUPS = ['byReason', 'byPayer', 'byStore', 'byArea', 'byWeek'] as const
export type IcFigureGroup = (typeof IC_FIGURE_GROUPS)[number]

/** The refusal codes the doors send (`InsuranceCancellationRefusal`, `InsuranceCancellationReasonRefusals`). */
export const IC_REFUSALS = {
  off: 'IC-OFF',
  pilot: 'IC-PILOT',
  store: 'IC-STORE',
  invoice: 'IC-INVOICE',
  notInsurance: 'IC-NOT-INSURANCE',
  open: 'IC-OPEN',
  reason: 'IC-REASON',
  note: 'IC-NOTE',
  state: 'IC-STATE',
  rejection: 'IC-REJECTION',
  range: 'IC-RANGE',
} as const

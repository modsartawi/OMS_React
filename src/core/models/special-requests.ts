/**
 * Special requests (BackOffice spec 4780; web 1047, 1048): the wire shapes of SIS.Api's `SpecialRequests*` doors, in the
 * server's camelCase. Dates are the server's local wall-clock stamps (`2026-12-05T10:30:00`); `0001-01-01…` = none.
 * Codes and states are machine values, matched here and turned into words by the pages.
 */

/** `SrKinds`: insurance waits for the insurance team; cash goes straight to supply. */
export const SR_KINDS = ['Cash', 'Insurance'] as const
export type SrKind = (typeof SR_KINDS)[number]

/** `SrRequestStates`. */
export const SR_REQUEST_STATES = ['Insurance', 'WaitingForStore', 'Supply', 'Closed'] as const
export type SrRequestState = (typeof SR_REQUEST_STATES)[number]

/** `SrLineStates`; the last four are final. */
export const SR_LINE_STATES = ['Supply', 'WaitingForStock', 'OnTheWay', 'Arrived', 'Collected', 'NotCollected', 'Refused', 'Cancelled'] as const
export type SrLineState = (typeof SR_LINE_STATES)[number]
export const SR_FINAL_LINE_STATES: readonly string[] = ['Collected', 'NotCollected', 'Refused', 'Cancelled']

/** `SrLineReasons`: why a line is where it is (`stateReason`). */
export const SR_LINE_REASONS = [
  'NoWarehouseStock',
  'NoWarehouse',
  'UrgentOff',
  'Described',
  'UrgentRefused',
  'NotDelivered',
  'NotSent',
  'PurchasingRefused',
  'ImportedOnTheWay',
  'ArrivalConfirmed',
] as const

/** `SrEventKinds`: what an event row records. */
export const SR_EVENT_KINDS = [
  'Raised',
  'Moved',
  'UrgentRaised',
  'InsuranceApproved',
  'InsuranceSentBack',
  'InsuranceRefused',
  'StoreAnswered',
  'PurchasingExpected',
  'PurchasingRefused',
  'PurchasingCoded',
  'StockArrived',
  'Issued',
  'CustomerMessaged',
  'Cancelled',
  'Imported',
  'ArrivalConfirmed',
] as const

/** `SpecialRequestRefusal` codes the store's doors answer with (400, the code on the envelope). */
export const SR_REFUSALS = {
  notFound: 'SR-NOT-FOUND',
  receiptNotFound: 'SR-RECEIPT-NOT-FOUND',
  receiptItem: 'SR-RECEIPT-ITEM',
  receiptDate: 'SR-RECEIPT-DATE',
  receiptUsed: 'SR-RECEIPT-USED',
  state: 'SR-STATE',
} as const

export interface SrLine {
  lineId: string
  lineNumber: number
  /** '' for a described line (a product not in the item master). */
  item: string
  /** The master's description, or the described line's text. */
  description: string
  qty: number
  state: string
  stateTime: string
  urgentRequestId: string
  stateReason: string
  warehouse: string
  storageLocation: string
  /** Less than `qty` = reduced ("2 of 3 approved"). */
  approvedQty: number
  /** OnTheWay: the day expected; WaitingForStock: purchasing's expectation (not a promise). */
  expectedOn: string
  refusalReason: string
  issuedOn: string
  arrivedOn: string
  collectedTrxNumber: string
  collectedValue: number
  collectedOn: string
  /** `HANDOVER` | `NIGHT` | ''. */
  collectedBy: string
  /** 4787: the line's current wait; null once final or while its request waits itself. Absent from an older server. */
  wait?: SrWait | null
}

export interface SrEvent {
  /** '' = the request's own event. */
  lineId: string
  kind: string
  fromState: string
  toState: string
  note: string
  by: string
  time: string
}

export interface SrRequest {
  requestId: string
  store: string
  storeName: string
  kind: string
  state: string
  stateTime: string
  customerName: string
  customerMobile: string
  /** The mobile is its last four digits (the reader does not raise for the store). */
  mobileMasked: boolean
  /** The customer — name and mobile — is masked (the reader is outside the store). */
  customerMasked: boolean
  note: string
  raisedBy: string
  raisedTime: string
  closedTime: string
  oldNumber: string
  lines: SrLine[]
  /** "Arrived, call the customer": open, and every open line Arrived. */
  arrived: boolean
  /** Oldest first; empty in a list. */
  events: SrEvent[]
  /** 4787: the request's own wait (Insurance, WaitingForStore); null in Supply (its lines wait) and once closed. */
  wait?: SrWait | null
  /** 4787: the longest current wait, in days. */
  ageDays?: number
  /** 4787: any current wait past its limit. */
  overdue?: boolean
}

/**
 * `GET SpecialRequests/NotCollected` (BackOffice 4786; review R6): a line the night moved to NotCollected - stock the store returns
 * or transfers, with the warehouse it came from.
 */
export interface SrNotCollectedLine {
  requestId: string
  store: string
  storeName: string
  lineId: string
  lineNumber: number
  item: string
  description: string
  /** What the customer asked for. */
  qty: number
  /** What the planner approved (the units that came); 0 = not recorded. */
  approvedQty: number
  /** The warehouse that supplied it (the way back) and its storage location; '' = not recorded. */
  warehouse: string
  storageLocation: string
  urgentRequestId: string
  arrivedOn: string
  /** When the line became NotCollected. */
  notCollectedOn: string
}

/** `GET SpecialRequests/Access`. `stores` = the stores the reader raises for (never the session's store). */
export interface SrAccess {
  canRaise: boolean
  canViewAll: boolean
  canListInsurance: boolean
  canAnswerInsurance: boolean
  canListPurchasing: boolean
  canAnswerPurchasing: boolean
  stores: string[]
}

export interface SrRaiseLine {
  item: string
  /** Used only when `item` is ''. */
  text: string
  qty: number
}

export interface SrRaiseBody {
  store: string
  customerName: string
  customerMobile: string
  kind: SrKind
  note: string
  lines: SrRaiseLine[]
}

/** One row of `GET SpecialRequests/Items?q=` (the material search's row, the fields the picker reads). */
export interface SrItemHit {
  materialNumber: string
  description: string
  description2?: string | null
  blocked?: boolean
}

export interface SrItemSearch {
  limited: boolean
  rows: SrItemHit[]
}

// ── oms 1048: the lists (BackOffice 4782, 4784, 4787) ──────────────────────────────────────────────────────────────

/** `SrWait` (4787): how long a request or a line has waited in its step, the days the step allows, and whether it is past them. */
export interface SrWait {
  /** `SrWaitSteps`: Insurance, WaitingForStore, Supply, WaitingForStock, OnTheWay, Arrived. */
  step: string
  since: string
  ageHours: number
  ageDays: number
  /** null = the step has no limit of days (on the way; waiting for stock, which is late after its expected day). */
  limitDays: number | null
  dueBy: string
  overdue: boolean
}

/** One row of `GET SpecialRequestsInsurance?state=` (`SrInsuranceItem`), oldest first. */
export interface SrInsuranceItem {
  request: SrRequest
  waitingSince: string
  ageHours: number
  ageDays: number
  limitDays: number | null
  overdue: boolean
}

/** One row of `GET SpecialRequestsPurchasing` (`SrPurchasingItem`): a line waiting for stock, oldest request first. */
export interface SrPurchasingItem {
  request: SrRequest
  line: SrLine
  waitingSince: string
  ageHours: number
  ageDays: number
  limitDays: number | null
  overdue: boolean
  /** What the line's warehouse has on open purchase orders for the item. */
  openQty: number
  /** Of which past its delivery date. */
  overdueQty: number
  /** The next open order's delivery day; `0001-01-01…` = none. */
  nextExpected: string
}

/** A refusal reason of a fixed list (`GET SpecialRequestsInsurance/Reasons`, `GET SpecialRequestsPurchasing/Reasons`). */
export interface SrReason {
  code: string
  label: string
  labelArabic: string
  /** OTHER: the refusal needs words. */
  needsNote: boolean
}

/** The insurance team's tabs: waiting for the team, and sent back to the store. */
export const SR_INSURANCE_STATES = ['Insurance', 'WaitingForStore'] as const

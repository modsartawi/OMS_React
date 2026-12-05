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

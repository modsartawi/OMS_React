// Demand planning — urgent requests (BackOffice spec 4716, ticket 4743; oms 1038): a store asks for an item outside its
// wave, the planner answers the same day, the store reads the answer and the expected day. As SIS.Api's
// `DemandPlanning/UrgentRequests*` doors answer them. Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none.

/** A request's life (`DpUrgentStates`): raised Open, then answered once — Approved (perhaps reduced) or Refused. */
export const URGENT_STATES = ['Open', 'Approved', 'Refused'] as const
export type UrgentState = (typeof URGENT_STATES)[number]

/** The refusal codes of the urgent-request doors (`DemandPlanningUrgentRefusal`), a 400 with `data.code`. */
export const URGENT_REFUSALS = [
  'DP-UR-NOT-FOUND',
  'DP-UR-STORE',
  'DP-UR-ITEM',
  'DP-UR-QTY',
  'DP-UR-REASON',
  'DP-UR-LIMIT',
  'DP-UR-DUPLICATE',
  'DP-UR-ANSWERED',
  'DP-UR-REFUSAL',
  'DP-UR-OWN-APPROVAL',
  'DP-UR-WAREHOUSE',
  'DP-UR-USER',
] as const

/** A reason of the fixed list (`dbo.DpUrgentReason`), active ones in their order. */
export interface UrgentReason {
  code: string
  nameEn: string
  nameAr: string
}

/** One request (`UrgentRequestView`). */
export interface UrgentRequest {
  urgentRequestId: string
  store: string
  storeName: string
  item: string
  description: string
  qty: number
  reasonCode: string
  reasonNameEn: string
  reasonNameAr: string
  /** The store's note; may be Arabic. */
  note: string
  state: string
  /** The supplying warehouse found at raise; '' = ambiguous, the planner names it on approval. */
  warehouse: string
  storageLocation: string
  raisedBy: string
  raisedTime: string
  answeredBy: string
  answeredTime: string
  approvedQty: number
  /** Why it was refused; may be Arabic. */
  refusalReason: string
  extraOrderId: string
  /** The day it is expected at the store: `0001-01-01…` unless approved. */
  expectedOn: string
  drawn: boolean
  drawnTime: string
  sentQty: number
  outcome: string
  outcomeReason: string
  /**
   * BackOffice 4783 (spec 4780, decision O5): who raised it — '' the store itself, `SpecialRequest` a customer's special
   * request (`sourceRef` = its line, `sourceNumber` = the request). Absent from an older server.
   */
  sourceKind?: string
  sourceRef?: string
  sourceNumber?: string
}

/** A store's week (`UrgentStoreWeek`), Sunday to Saturday: how many it may raise, has raised, has left, and when it reopens. */
export interface UrgentStoreWeek {
  store: string
  storeName: string
  limit: number
  used: number
  left: number
  weekFrom: string
  weekTo: string
  /** The next Sunday: the day the limit opens again. */
  reopensOn: string
}

/** `GET DemandPlanning/UrgentRequests/Store?store=` (`UrgentStorePage`): only the stores listed for the user. */
export interface UrgentStorePage {
  today: string
  stores: UrgentStoreWeek[]
  reasons: UrgentReason[]
  /** The shown stores' requests of the last 8 weeks, newest first. */
  requests: UrgentRequest[]
}

/** `POST DemandPlanning/UrgentRequests` (`UrgentRaiseRequest`). */
export interface UrgentRaiseBody {
  store: string
  item: string
  qty: number
  reasonCode: string
  note: string
}

/** The store's last order of the item (`UrgentLastOrder`, from `DpOrderLineOutcome`) and how far it got. */
export interface UrgentLastOrder {
  day: string
  qty: number
  orderType: string
  /** `DpOutcomes`: Pending, Sent, SentDifferentQuantity, SentReduced, NotSent, Skipped (a push line a guard skipped, 4741). */
  outcome: string
  reason: string
  sapQty: number
  /** `DpDeliveryStates`: Awaiting, Issued, Received, IssuedShort, NotDelivered ('' = not followed). */
  deliveryState: string
  issuedQty: number
  issuedOn: string
  receivedQty: number
  receivedOn: string
  expectedStatus: string
  expectedOn: string
}

/** A planner's row (`UrgentPlannerRow`): stocks are null when SAP could not be read. */
export interface UrgentPlannerRow {
  request: UrgentRequest
  storeStock: number | null
  onTheWay: number | null
  warehouseStock: number | null
  /** Null when the store never ordered the item through demand planning. */
  lastOrder: UrgentLastOrder | null
}

/** `GET DemandPlanning/UrgentRequests?day=&state=&warehouse=` (`UrgentPlannerPage`): raised that day, or still open. */
export interface UrgentPlannerPage {
  day: string
  /** Set when SAP could not be read: the rows carry no stock then. */
  sapMessage: string
  rows: UrgentPlannerRow[]
}

/** `POST …/{id}/Approve` / `…/Refuse` (`UrgentAnswerBody`): `qty` 0 or absent = all; `warehouse` '' = the one found. */
export interface UrgentAnswerBody {
  qty?: number
  warehouse?: string
  reason?: string
}

/** A store user's line (`UrgentStoreUserView`): who may raise for which store. */
export interface UrgentStoreUser {
  userId: string
  userName: string
  store: string
  storeName: string
  addedBy: string
  addedTime: string
}

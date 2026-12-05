// Demand planning — supply ahead (BackOffice spec 4714): where a sent line got to (ticket 4720) and when an unsent or
// undelivered line is expected (ticket 4723), as SIS.Api's `DemandPlanning/Outcomes` and `DemandPlanning/Outcomes/Lines`
// answer them. Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none. The expected date is a FORECAST.

import type { TypedLine } from './demand-planning-other-orders'

/** Where a sent line got to (`DpDeliveryStates`); `''` = not followed yet (it is followed from the night after it is judged). */
export const DELIVERY_STATES = ['Awaiting', 'Issued', 'Received', 'IssuedShort', 'NotDelivered'] as const

/** The expected date's status (`DpExpectedStates`); `''` = not calculated (the line carries none). */
export const EXPECTED_STATUSES = ['Expected', 'NoDeliveryExpected', 'NotCovered'] as const

/** The line list's filters (`state=`): `Unmet`, then the outcomes the list can narrow to, then the delivery states. */
export const LINE_FILTERS = ['Unmet', 'NotSent', 'SentReduced', ...DELIVERY_STATES] as const

/** One warehouse's outcome totals of a day (`OutcomeWarehouseTotals`). */
export interface OutcomeWarehouseTotals {
  warehouse: string
  lines: number
  units: number
  pending: number
  sent: number
  sentReduced: number
  sentDifferentQuantity: number
  notSent: number
  reasons: Record<string, number>
  // ticket 4720: where the sent lines got to; a sent line not followed yet is in none of the five
  awaiting: number
  issued: number
  received: number
  issuedShort: number
  notDelivered: number
  /** SAP's ordered quantity over the not-delivered lines. */
  notDeliveredUnits: number
  /** Ordered less issued, over the issued-short lines. */
  shortUnits: number
  /** notSent + notDelivered + issuedShort. */
  unmetLines: number
  /** The not-sent quantity + notDeliveredUnits + shortUnits (awaiting is not unmet). */
  unmetUnits: number
}

/** `GET DemandPlanning/Outcomes?day=` (`OutcomeDay`). */
export interface OutcomeDay {
  day: string
  /** The outcome night's status, '' when none. */
  nightStatus: string
  warehouses: OutcomeWarehouseTotals[]
}

/** One line of the outcome record (`DpOutcomeLine`). */
export interface OutcomeLine extends TypedLine {
  day: string
  store: string
  /** May be Arabic. */
  storeName: string
  item: string
  description: string
  warehouse: string
  storageLocation: string
  /** Calculated. */
  qty: number
  /** '' (pending) | Sent | SentReduced | SentDifferentQuantity | NotSent. */
  outcome: string
  reason: string
  sapDocument: string
  sapQty: number
  otherWarehouse: string
  // ticket 4720
  deliveryState: string
  deliveryReason: string
  deliveryDocument: string
  issuedQty: number
  issuedOn: string
  receivedQty: number
  receivedOn: string
  // ticket 4723: a forecast — "expected", never a promise
  expectedStatus: string
  expectedOn: string
  /** What the line is owed. */
  expectedQty: number
  /** The purchase order line the date relies on; '' = the stock on hand. */
  expectedDocument: string
  expectedLine: string
  /** The item was sent to the store again since: the date is no longer recalculated. */
  isExpectedClosed: boolean
  expectedCheckedTime: string
}

/** `GET DemandPlanning/Outcomes/Lines?day=&warehouse=&state=&store=&page=&pageSize=` (`DpOutcomeLinePage`). */
export interface OutcomeLinePage {
  total: number
  page: number
  pageSize: number
  lines: OutcomeLine[]
}

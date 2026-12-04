// Demand planning — supply ahead (BackOffice spec 4714, ticket 4721): the transport orders already made in SAP and not yet
// issued, as SIS.Api's `DemandPlanning/Runs/{runId}/OpenOrders` answers them. Issued stock is already in the store's
// stock; what is open is "ordered, not yet issued" (never "in transit").

/** The warehouse's switch (`DemandPlanning:SupplyAhead:OpenOrders:<warehouse>`), saved per line; `''` = a run before 4721. */
export const OPEN_ORDER_MODES = ['Off', 'Shadow', 'On'] as const
export type OpenOrderMode = (typeof OPEN_ORDER_MODES)[number]

/** Why an open line was not subtracted: SAP made no delivery after the day it was created, or older than the limit. An unknown one is labelled `other`. */
export const NOT_COUNTED_REASONS = ['TooOld', 'NoDelivery'] as const

/** One open transport-order line a run read for a store and item (`RunOpenOrderView`). */
export interface RunOpenOrder {
  store: string
  item: string
  /** May be Arabic. */
  description: string
  /** SAP transport order (EBELN). */
  document: string
  /** EBELP. */
  line: string
  /** RESWK. */
  supplyingPlant: string
  /** `yyyy-MM-dd`. */
  createdOn: string
  /** The run's day less `createdOn`. */
  ageDays: number
  orderedQty: number
  /** Put on a delivery document in SAP (EKBE VGABE '8'); a line past its creation day with none is not counted. */
  deliveredQty: number
  issuedQty: number
  /** Ordered less issued. */
  openQty: number
  /** False: not subtracted (see `reason`). */
  isCounted: boolean
  /** Why it was not subtracted: `NoDelivery` | `TooOld`; `''` = counted. Absent (a server before the change) = too old. */
  reason?: string
}

/** `GET DemandPlanning/Runs/{runId}/OpenOrders?store=&old=&page=&pageSize=`. */
export interface RunOpenOrderPage {
  total: number
  page: number
  pageSize: number
  lines: RunOpenOrder[]
}

// Demand planning — the other order types (BackOffice spec 4716, ticket 4738): extra orders (manual today; push, opening
// and urgent from their own producers) as SIS.Api's `DemandPlanning/ExtraOrders*` answer them, and the order type every
// release line and outcome line now carries. Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none.

/** Every order type a line can have (`DpOrderTypes`), in the server's spelling. `Regular` = the run asked for it. */
export const ORDER_TYPES = ['Regular', 'Manual', 'Push', 'Opening', 'Urgent'] as const
export type OrderType = (typeof ORDER_TYPES)[number]

/** An extra order's states (`DpExtraOrderStates`): Draft → Approved → Drawn, or Cancelled from Draft/Approved. */
export const EXTRA_ORDER_STATES = ['Draft', 'Approved', 'Drawn', 'Cancelled'] as const
export type ExtraOrderState = (typeof EXTRA_ORDER_STATES)[number]

/** The refusal codes of the extra-order doors (`DemandPlanningExtraOrderRefusal`). */
export const EXTRA_ORDER_REFUSALS = [
  'DP-XO-NOT-FOUND',
  'DP-XO-TYPE',
  'DP-XO-WAREHOUSE',
  'DP-XO-REASON',
  'DP-XO-LINES',
  'DP-XO-LINE',
  'DP-XO-STORE',
  'DP-XO-ITEM',
  'DP-XO-STATE',
  'DP-XO-OWN-APPROVAL',
] as const

/** One line of an extra order (`ExtraOrderLineView`). */
export interface ExtraOrderLine {
  extraLineId: string
  lineNumber: number
  store: string
  /** The MRP item, no leading zeros. */
  item: string
  description: string
  qty: number
  /** The run the line was drawn into; '' = not drawn yet. */
  drawnRunId: string
  drawnReleaseId: string
  drawnTime: string
  /** The release's outcome for the line (`DpOutcomes`), once drawn. */
  outcome: string
  reason: string
  sentQty: number
}

/** An extra order (`ExtraOrderView`); `lines` is empty in a list. */
export interface ExtraOrder {
  extraOrderId: string
  orderType: string
  warehouse: string
  /** '' = the storage location of the run it is drawn into. */
  storageLocation: string
  state: string
  reasonCode: string
  /** May be Arabic. */
  reason: string
  sourceRef: string
  author: string
  addedTime: string
  updatedTime: string
  approvedBy: string
  approvedTime: string
  cancelledBy: string
  cancelledTime: string
  drawnTime: string
  lineCount: number
  units: number
  drawnLines: number
  lines: ExtraOrderLine[]
}

/** `GET DemandPlanning/ExtraOrders?type=&state=&warehouse=&page=&pageSize=` (`ExtraOrderPage`), newest first. */
export interface ExtraOrderPage {
  total: number
  page: number
  pageSize: number
  orders: ExtraOrder[]
}

/** `POST` / `PUT DemandPlanning/ExtraOrders` (`ExtraOrderRequest`). */
export interface ExtraOrderBody {
  warehouse: string
  storageLocation: string
  reason: string
  reasonCode: string
  lines: { store: string; item: string; qty: number }[]
}

/**
 * The order type a release line (`ReleaseLineView`) or an outcome line (`DpOutcomeLine`) carries since 4738. Optional: an
 * answer from a SIS.Api before 4738 has none, and such a line is regular.
 */
export interface TypedLine {
  /** Regular when the run asked for the line, else the first extra type. */
  orderType?: string
  /** What the run asked. */
  regularQty?: number
  /** What the extra orders added. */
  extraQty?: number
  /** The extra types merged into the line, comma-separated, by priority. */
  extraType?: string
}

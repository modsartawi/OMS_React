// Demand planning — a new store's opening order (BackOffice spec 4716, ticket 4742), as SIS.Api's
// `DemandPlanning/OpeningOrders*` doors answer it. Its own file beside `demand-planning-other-orders.ts`, so the other web
// tickets of the spec (1036, 1038) do not edit the same lines. Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none.
import type { ExtraOrder } from './demand-planning-other-orders'

/** An opening order's states (`DpOpeningStates`): Open (the regular run skips the store) until the planner finishes it. */
export const OPENING_STATES = ['Open', 'Finished'] as const
export type OpeningState = (typeof OPENING_STATES)[number]

/** The refusal codes of the opening-order doors (`DemandPlanningOpeningRefusal`). */
export const OPENING_REFUSALS = [
  'DP-OPEN-HISTORY',
  'DP-OPEN-CLUSTER',
  'DP-OPEN-STORE',
  'DP-OPEN-WAREHOUSE',
  'DP-OPEN-COVER',
  'DP-OPEN-OPEN',
  'DP-OPEN-NOT-FOUND',
  'DP-OPEN-STATE',
  'DP-OPEN-LINES',
  'DP-OPEN-LINE',
  'DP-OPEN-RELEASED',
  'DP-OPEN-PART',
  'DP-OPEN-MATRIX',
] as const

/** One line of an opening order (`OpeningLineView`). */
export interface OpeningLine {
  openingLineId: string
  lineNumber: number
  /** The MRP item, no leading zeros. */
  item: string
  description: string
  category: string
  /** The item's grade in the cluster's list. */
  grade: number
  /** Units a day a trading store of the cluster sold. */
  averageSale: number
  packSize: number
  /** What the builder proposed; kept when the planner changes `qty`. */
  proposedQty: number
  qty: number
  removed: boolean
  /** The part (an extra order of type Opening) the line was last released in; '' = never. */
  partOrderId: string
  /** In a part that still holds it (a cancelled part's undrawn line is free again). */
  isReleased: boolean
  drawnRunId: string
  outcome: string
  sentQty: number
  /**
   * Why the release skipped or reduced the line (the part's line's reason, e.g. `PushDeadStock`: the store-item is on
   * the dead-stock list); '' when it went whole or is not drawn yet. BackOffice spec 4802.
   */
  reason?: string
}

/** An opening order (`OpeningOrderView`); `lines` and `parts` are empty in a list. */
export interface OpeningOrder {
  openingOrderId: string
  store: string
  warehouse: string
  cluster: string
  coverDays: number
  averageDays: number
  tradingStores: number
  state: string
  author: string
  addedTime: string
  updatedTime: string
  finishedBy: string
  finishedTime: string
  lineCount: number
  units: number
  releasedLines: number
  lines: OpeningLine[]
  /** The parts released, each an extra order of type Opening (its `lines` empty). */
  parts: ExtraOrder[]
}

/** `GET DemandPlanning/OpeningOrders?store=&state=&page=&pageSize=` (`OpeningOrderPage`), newest first. */
export interface OpeningOrderPage {
  total: number
  page: number
  pageSize: number
  orders: OpeningOrder[]
}

/** `POST DemandPlanning/OpeningOrders` (`OpeningOrderRequest`); `coverDays` 0 = the server's setting. */
export interface OpeningOrderBody {
  store: string
  warehouse: string
  coverDays: number
}

/** `PUT …/Lines/{lineId}` (`OpeningLineRequest`): whole packs (0 allowed), or the line removed. */
export interface OpeningLineBody {
  qty: number
  removed: boolean
}

/** `POST …/Parts` (`OpeningPartRequest`): a category OR chosen lines, one of the two. */
export type OpeningPartBody = { category: string } | { lineIds: string[] }

/** `GET DemandPlanning/OpeningOrders/Access`. */
export interface OpeningAccess {
  canView: boolean
  canEnter: boolean
  canApprove: boolean
}

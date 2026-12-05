// Demand planning — supply ahead (BackOffice spec 4714): a warehouse's stock projected by day for 28 days (ticket 4722)
// and the items that run out before their next delivery (ticket 4724), as SIS.Api's `DemandPlanning/Projection` and
// `DemandPlanning/Shortages` answer them. Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none.
// A shortfall is "short", never negative stock. The list proposes no quantity to buy.

/** One day of an item's projection at a storage location (`DpProjectedDay`). */
export interface ProjectionDay {
  day: string
  /** Arrives this day. */
  inboundQty: number
  /** The stores' orders this day. */
  drawQty: number
  /** End of day, never below zero. */
  stockQty: number
  /** The part of the draw not covered. */
  shortQty: number
  /** What the stores' issued returns bring this day (oms 1052, BackOffice 4807): inside `stockQty`, NOT inside `inboundQty`. */
  returnQty?: number
}

/**
 * A store's return of the item to the warehouse (`DpProjectionReturnView`; oms 1052, BackOffice 4807). `issued`: on its
 * way, counted on `arrivesOn` unless `isOverdue` (late by more than its route's days: listed, not counted any more).
 * `proposed`: approved and not issued yet: never counted ("proposed back from stores").
 */
export interface ProjectionReturn {
  returnId: string
  store: string
  warehouse: string
  storageLocation: string
  item: string
  /** `issued` | `proposed`. */
  kind: string
  /** The return's own state (`RETURN_STATES` of the dead stock). */
  state: string
  qty: number
  /** null for a proposed one. */
  issuedOn: string | null
  arrivesOn: string | null
  overdueFrom: string | null
  isOverdue: boolean
}

/** A store's draw on a short day (`DpProjectedShortfallView`). */
export interface ProjectionShortfall {
  day: string
  store: string
  drawQty: number
}

/** One of the item's open purchase order lines at the location (`DpProjectionInboundView`). */
export interface ProjectionInbound {
  document: string
  line: string
  supplier: string
  /** May be Arabic. */
  supplierName: string
  openQty: number
  expectedDate: string
  expectedSource: string
  /** Overdue on day 0: not counted in the days. */
  isOverdue: boolean
}

/** The item at one storage location (`DpProjectionLocationView`). */
export interface ProjectionLocation {
  storageLocation: string
  /** SAP unrestricted stock on day 0. */
  stockToday: number
  /** The days' short quantities, summed. */
  shortQty: number
  /** `0001-01-01T00:00:00` = never short. */
  firstShortDay: string
  /** Always 28, day 0 first. */
  days: ProjectionDay[]
  /** Day, then store. */
  shortfalls: ProjectionShortfall[]
  /** Expected date ascending. */
  inbound: ProjectionInbound[]
  /** oms 1052 (BackOffice 4807): the stores' returns of the item, by store; empty while returns are off. */
  returns?: ProjectionReturn[]
  /** The sum of the `proposed` ones: "proposed back from stores", never counted. */
  returnsProposedQty?: number
}

/** `GET DemandPlanning/Projection?warehouse=&item=` (`DpProjectionView`). */
export interface ProjectionView {
  warehouse: string
  item: string
  itemName: string
  /** Day 0; `0001-01-01T00:00:00` = no projection for the warehouse yet. */
  day: string
  builtTime: string
  /** `night` | `release`. */
  builtBy: string
  releaseId: string
  status: string
  error: string
  warehouses: string[]
  locations: ProjectionLocation[]
  /** oms 1052 (BackOffice 4807): the projection counts the stores' issued returns; false = show nothing of them. */
  returnsOn?: boolean
}

/** What the projection was built by: the night's job or a release. */
export const BUILT_BY = ['night', 'release'] as const

/** A store affected in the gap (`DpShortageStore`). */
export interface ShortageStore {
  store: string
  qty: number
  firstDay: string
}

/** One item that runs out before its next delivery (`DpShortageRow`). */
export interface ShortageRow {
  warehouse: string
  storageLocation: string
  item: string
  itemName: string
  stockToday: number
  /** The first day of the stretch at zero stock. */
  runsOutOn: string
  /** `0001-01-01T00:00:00` when no delivery is expected. */
  nextDeliveryOn: string
  noDeliveryExpected: boolean
  nextDocument: string
  nextLine: string
  nextSupplier: string
  nextSupplierName: string
  /** All expected that day. */
  nextQty: number
  /** Open on the item's overdue lines: not expected, shown to chase. */
  overdueQty: number
  daysWithoutStock: number
  shortQty: number
  unitsAffected: number
  /** Quantity descending. */
  stores: ShortageStore[]
  /** oms 1052 (BackOffice 4807): the issued returns counted over the 28 days (already inside the row's figures). */
  returnQty?: number
  /** "Proposed back from stores": approved, not issued yet, not counted. */
  proposedReturnQty?: number
}

/** `GET DemandPlanning/Shortages?warehouse=` (`DpShortageListView`). Rows: no delivery expected first, then units affected. */
export interface ShortageList {
  warehouse: string
  day: string
  builtTime: string
  builtBy: string
  releaseId: string
  status: string
  error: string
  warehouses: string[]
  rows: ShortageRow[]
  /** oms 1052 (BackOffice 4807): false = the two return columns are not shown. */
  returnsOn?: boolean
}

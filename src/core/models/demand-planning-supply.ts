// Demand planning — supply ahead (BackOffice spec 4714): each supplier's measured lead time (ticket 4718) and the open
// purchase order lines on their way to a warehouse (ticket 4719), as SIS.Api's `DemandPlanning/LeadTimes` and
// `DemandPlanning/Inbound` answer them. Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none.

/** The newest week's / night's job: `''` = never run. */
export const SUPPLY_STATUSES = ['waiting', 'running', 'done', 'failed'] as const

/** Where a supplier's lead time came from: `planned` = fewer than five receipts, SAP's planned delivery time. */
export const LEAD_TIME_SOURCES = ['measured', 'planned'] as const

/** Why a line's expected date is what it is. */
export const EXPECTED_SOURCES = ['confirmation', 'measured', 'warehouse', 'planned'] as const

/** One supplier's lead time at a warehouse (`DpSupplierLeadTimeView`). */
export interface SupplierLeadTime {
  supplier: string
  /** May be Arabic. */
  supplierName: string
  /** Days from order to first receipt, the median. */
  medianDays: number
  /** The 80th percentile, nearest rank: the slower end. */
  p80Days: number
  /** Received lines in the 180 days. */
  receipts: number
  /** Lines ordered in the 180 days. */
  lines: number
  /** 0..1: received within a day of SAP's date. */
  onDateShare: number
  source: string
  /** SAP's planned delivery time (median of EKPO.PLIFZ). */
  plannedDays: number
  items: number
}

/** `GET DemandPlanning/LeadTimes?warehouse=` (`DpLeadTimeWarehouseView`). */
export interface LeadTimeWarehouse {
  warehouse: string
  /** The Sunday of the week the rows were measured in. */
  week: string
  builtTime: string
  status: string
  error: string
  warehouses: string[]
  /** Slowest first (the server's order). */
  suppliers: SupplierLeadTime[]
}

/** One open purchase order line (`DpInboundLineView`). Quantities in base units. */
export interface InboundLine {
  /** SAP purchase order (EBELN). */
  document: string
  /** Its item (EBELP). */
  line: string
  supplier: string
  supplierName: string
  storageLocation: string
  item: string
  itemName: string
  orderedOn: string
  orderedQty: number
  receivedQty: number
  openQty: number
  /** SAP's delivery date (first schedule line). */
  sapDate: string
  /** The supplier's confirmation (latest EKES). */
  confirmedDate: string
  /** Our expected date. */
  expectedDate: string
  expectedSource: string
  leadDays: number
  p80Days: number
  /** The first day the line counts as overdue. */
  overdueFrom: string
  isOverdue: boolean
}

/** One item's open lines (`DpInboundItemView`). */
export interface InboundItem {
  item: string
  itemName: string
  openQty: number
  nextExpected: string
  overdueQty: number
  /** Expected date ascending. */
  lines: InboundLine[]
}

/** `GET DemandPlanning/Inbound?warehouse=&item=` (`DpInboundWarehouseView`). */
export interface InboundWarehouse {
  warehouse: string
  night: string
  builtTime: string
  status: string
  error: string
  warehouses: string[]
  items: InboundItem[]
  /** The lines overdue today, longest overdue first. */
  overdue: InboundLine[]
}

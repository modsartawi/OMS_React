// Demand planning — Today (BackOffice spec 4715, ticket 4735): SIS.Api's `GET DemandPlanning/Today?day=&top=`
// (`DpTodayView`). A part whose switch is off on the server is ABSENT (`null`/missing), never zero: the page does not draw it.

import type { ShortageRow } from './demand-planning-projection'

/** The lists a Today count opens (`DpTodayLists`). */
export const TODAY_LISTS = ['Run', 'OpenOrders', 'OutcomeLines', 'Unmet', 'Shortages', 'ChangeRequests'] as const
export type TodayList = (typeof TODAY_LISTS)[number]

/** One list a count opens, what the list needs, the API route it reads and how many rows it shows (`DpTodayOpen`). */
export interface TodayOpen {
  list: TodayList | string
  warehouse: string
  runId: string
  /** `yyyy-MM-dd`, for the lists read by day. */
  day: string
  /** The route the list reads, relative to the API root (`DemandPlanning/Unmet?from=…`). */
  api: string
  count: number
}

/** A count and the lists it opens: `count` is the sum of the opens' counts (`DpTodayCount`). */
export interface TodayCount {
  count: number
  units: number
  opens: TodayOpen[]
}

export interface TodayRun {
  runId: string
  orderKind: string
  storageLocation: string
  orderNumber: string
  /** `running` while a store is open, else `done`. */
  status: string
  storeCount: number
  waiting: number
  running: number
  done: number
  failed: number
  lines: number
  /** The run has a release (a wave). */
  released: boolean
  waveCode: string
}

export interface TodayWave {
  runId: string
  releaseId: string
  waveCode: string
  mode: string
  releasedBy: string
  addedTime: string
  lines: number
  sent: number
  removed: number
}

export interface TodayRelease {
  /** The warehouse's switch now: Off | Shadow | On. */
  mode: string
  method: string
  /** Every regular run of the day at the warehouse is released. */
  released: boolean
  /** The lines the day's waves sent; absent while nothing is released. */
  linesSent?: number | null
  waves: TodayWave[]
}

export interface TodayWarehouse {
  /** `''` for the vendor-direct runs. */
  warehouse: string
  /** Absent when the run worker is switched off. */
  runs?: TodayRun[] | null
  /** Absent when the warehouse's release is Off and nothing was released there on the day. */
  release?: TodayRelease | null
  unmet: TodayCount
}

/** The row of totals; each is absent when its part is absent everywhere. */
export interface TodayTotals {
  warehouses: number
  runs?: number | null
  failedStores?: number | null
  linesSent?: number | null
  unmetLines: number
  shortages?: number | null
}

export interface TodayWaiting {
  /** Absent until ticket 4730 lands. */
  changeRequests?: TodayCount | null
  oldOpenOrders?: TodayCount | null
  failedStores?: TodayCount | null
}

export interface TodayShortageWarehouse {
  warehouse: string
  /** Day 0 of the projection. */
  day: string
  open: TodayOpen
  /** The list's first rows, in its order. */
  rows: ShortageRow[]
}

export interface TodayShortages {
  count: number
  warehouses: TodayShortageWarehouse[]
}

export interface TodayView {
  /** `yyyy-MM-dd`. */
  day: string
  warehouses: TodayWarehouse[]
  totals: TodayTotals
  waiting: TodayWaiting
  /** Absent when the projection is switched off. */
  shortages?: TodayShortages | null
}

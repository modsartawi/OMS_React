// Demand planning — forecast and cover days (BackOffice spec 4791; oms 1049). SIS.Api's spec-4791 doors, camel case of the
// server's classes as it ships them:
// - the test bench (ticket 4792): `POST/GET DemandPlanning/Bench/Runs`, `GET DemandPlanning/Bench/Runs/{benchRunId}`;
// - the speed classes (ticket 4794): `GET DemandPlanning/SpeedClasses?store=`;
// - the shadow differences (oms 1049): `GET DemandPlanning/Forecast/ShadowDifferences?warehouse=&day=`;
// - "why" additions (4793, 4794, 4796): `lastLine.average`, `lastLine.shelfMinimum`, `speedClass`.
// Each route is a 404 where its server switch is off.

/** The bench's methods by name (`BenchMethods`): today's calculation, the in-stock average (4793), the shelf minimum (4796). */
export const BENCH_METHODS = ['today', 'in-stock-days', 'shelf-minimum'] as const
export type BenchMethod = (typeof BENCH_METHODS)[number]

/** `DpSpeedClasses`: the codes, from one a day or more down to no sale; `new` outranks every rate. `all` = the total. */
export const SPEED_CLASSES = ['fast', 'medium', 'slow', 'rare', 'none', 'new'] as const
export type SpeedClass = (typeof SPEED_CLASSES)[number]

/** `DpBenchStates`. */
export const BENCH_STATES = ['waiting', 'running', 'done', 'failed', 'refused'] as const

/** The body of `POST DemandPlanning/Bench/Runs`: days `yyyy-MM-dd`. */
export interface BenchStartBody {
  warehouse: string
  from: string
  to: string
  methods: string[]
}

/** One score of a run: a method over a speed class and a category (`all`/`all` = the method's total). */
export interface BenchScore {
  method: string
  speedClass: string
  category: string
  storeItems: number
  lines: number
  units: number
  emptyShelfDays: number
  unitsShort: number
  soldUnits: number
  stockUnitsAvg: number
  stockValueAvg: number
  stockDays: number
}

/** `BenchRunView`. */
export interface BenchRun {
  benchRunId: string
  warehouse: string
  from: string
  to: string
  methods: string[]
  state: string
  startedBy: string
  addedTime: string
  finishedTime: string | null
  error: string
  attempts: number
  salesFrom: string | null
  stockFrom: string | null
  stores: number
  storeItems: number
  days: number
  note: string
  scores: BenchScore[]
}

/** `DpSpeedClassCount`. */
export interface SpeedClassCount {
  speedClass: string
  items: number
  stockedItems: number
  stockUnits: number
  stockValue: number
}

/** `DpSpeedClassStoreCounts`: the latest done night's classes of a store; `night` null when none is done. */
export interface SpeedClassStoreCounts {
  store: string
  night: string | null
  classes: SpeedClassCount[]
  items: number
  stockedItems: number
  stockUnits: number
  stockValue: number
}

/** `DpSpeedClassLine` ("why"'s `speedClass`). */
export interface SpeedClassLine {
  night: string
  store: string
  item: string
  speedClass: string
  pattern: string
  ratePerDay: number
  soldUnits: number
  weeksSold: number
  inStockDays: number
  stockUnits: number
  stockValue: number
  category: string
}

/** `DpLineAverage` ("why"'s `lastLine.average`): null when the run's average mode was Off. */
export interface LineAverage {
  mode: string
  /** `DpAverageUsed`: `desktop` | `in-stock` | `fell-back`. */
  used: string
  avgDesktop: number
  avgInStock: number
  avgUsed: number
  desktopDays: number
  inStockDays: number
  daysLeftOut: number
  unitsLeftOut: number
  fellBack: boolean
  qtyDesktop: number
  qtyInStock: number
}

/** `DpLineShelfMinimum` ("why"'s `lastLine.shelfMinimum`): null for a line not slow or rare, or a run with slow items Off. */
export interface LineShelfMinimum {
  mode: string
  speedClass: string
  shelfMinimum: number
  /** `''` = no rule: one pack. */
  ruleId: string
  qtyAverage: number
  qtyShelfMinimum: number
  orderedToShelfMinimum: boolean
}

/** `DpShadowDifferenceRow`. */
export interface ShadowDifferenceRow {
  store: string
  item: string
  description: string
  speedClass: string
  qtyToday: number
  qtyNew: number
}

/** `DpShadowModeDifferences`: one mode in the latest run of the day that ran it in Shadow or On. */
export interface ShadowModeDifferences {
  runId: string
  mode: string
  lines: number
  unitsToday: number
  unitsNew: number
  higher: number
  lower: number
  failedStores: number
  rows: ShadowDifferenceRow[]
}

/** `DpShadowDifferenceView`: a mode is null when no run of the day ran it in Shadow or On. */
export interface ShadowDifferenceView {
  warehouse: string
  day: string
  average: ShadowModeDifferences | null
  slowItems: ShadowModeDifferences | null
}

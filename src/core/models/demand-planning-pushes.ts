// Demand planning — pushes (BackOffice spec 4716, tickets 4740 / 4741 / 4744; oms 1036): a planned send of chosen items to
// chosen stores, checked store by store by three guards, approved by another planner, drawn into each store's next release,
// and measured eight weeks after its last store received it. As SIS.Api's `DemandPlanning/Pushes*` doors answer them.
// Dates are local wall clock, no zone; `0001-01-01T00:00:00` = none.

/** How a plan names its lines (`DpPushBases`): typed lines, an uploaded file, or a rule over the matrix. */
export const PUSH_BASES = ['Lines', 'Upload', 'Rule'] as const
export type PushBasis = (typeof PUSH_BASES)[number]

/** The three guards, as a plan's `guardsOff` names them (`DpPushGuards`). */
export const PUSH_GUARDS = ['Blocked', 'Cover', 'Shelf'] as const
export type PushGuard = (typeof PUSH_GUARDS)[number]

/** What the guards did to a line (`PushGuardLine.outcome`): sent as planned, reduced, or skipped. */
export const PUSH_CHECK_OUTCOMES = ['Sent', 'SentDifferentQuantity', 'Skipped'] as const

/** Why a guard skipped or reduced a line (`DpPushGuardReasons`). */
export const PUSH_GUARD_REASONS = ['PushBlocked', 'PushCoverAboveCeiling', 'PushShelfMaximum', 'PushDeadStock'] as const

/** How a measured push sold (`PushMeasureView.reading`). */
export const PUSH_READINGS = ['Sold', 'OnShelf', 'NotDelivered'] as const
export type PushReading = (typeof PUSH_READINGS)[number]

/** The weekly measure's status (`PushMeasurePage.status`); '' before the first week. */
export const PUSH_MEASURE_STATUSES = ['waiting', 'running', 'done', 'failed'] as const

/** The refusal codes of the push doors (`DemandPlanningPushRefusal`). */
export const PUSH_REFUSALS = [
  'DP-PUSH-NOT-FOUND',
  'DP-PUSH-NAME',
  'DP-PUSH-BASIS',
  'DP-PUSH-RULE',
  'DP-PUSH-NO-STORE',
  'DP-PUSH-UPLOAD',
  'DP-PUSH-MATRIX',
  'DP-PUSH-GUARD',
  'DP-PUSH-SAP',
] as const

/** One store's quantity of one item (`PushPlanLine`). */
export interface PushLine {
  store: string
  item: string
  qty: number
}

/** One item of a rule: whole units per store, or whole packs of the store's pack size — never both. */
export interface PushRuleItem {
  item: string
  qty: number
  packs: number
}

/** A plan's rule (`PushRule`): each given choice narrows; at least one of clusters, regions, stores. */
export interface PushRule {
  clusters: number[]
  regions: string[]
  stores: string[]
  storeListId: string
  rangedOnly: boolean
  items: PushRuleItem[]
}

/** The plan's guard settings (`PushGuardSettings`); null in a request = all on, a ceiling of 30 days. */
export interface PushGuardSettings {
  skipBlocked: boolean
  skipAboveCover: boolean
  coverCeilingDays: number
  shelfMaximum: boolean
}

/** `POST /Resolve`, `POST` and `PUT DemandPlanning/Pushes` (`PushPlanRequest`). */
export interface PushPlanBody {
  name: string
  warehouse: string
  storageLocation: string
  reason: string
  basis: PushBasis | string
  lines: PushLine[]
  rule: PushRule | null
  guards: PushGuardSettings | null
  shelfMaximums: { item: string; qty: number }[]
}

/** What the guards saw for one line (`PushGuardLine`). */
export interface PushCheck {
  store: string
  item: string
  plannedQty: number
  stock: number
  onTheWay: number
  averageSale: number
  /** null = the store sells none: no cover, the ceiling does not apply. */
  daysOfCover: number | null
  /** 0 = none. */
  shelfMax: number
  /** What would be sent. */
  qty: number
  outcome: string
  reason: string
  checkedTime: string
}

/** `POST DemandPlanning/Pushes/Resolve` and `/Upload` (`PushPlanResolution`): nothing saved. */
export interface PushResolution {
  lines: PushLine[]
  storeCount: number
  itemCount: number
  units: number
  matrixNight: string
  guards: PushGuardSettings
  /** One per line, in `lines` order (since 4741). */
  checks: PushCheck[]
  /** The warehouse's order between the order types when it is short; null from a server before it ([] = parity). */
  priority: string[] | null
  /** The warehouse's stock of each item (null = SAP could not be read for it); null from a server before it. */
  warehouseStock: PushWarehouseStock[] | null
}

/** The supplying warehouse's stock of one item of a push, as the preview read it. */
export interface PushWarehouseStock {
  item: string
  stock: number | null
}

export interface PushPlanItem {
  item: string
  description: string
  qty: number
  packs: number
  stores: number
  units: number
  shelfMax: number
}

export interface PushPlanStoreLine {
  extraLineId: string
  item: string
  description: string
  qty: number
  drawnRunId: string
  drawnReleaseId: string
  drawnTime: string
  waveCode: string
  releaseDay: string
  outcome: string
  reason: string
  sentQty: number
  /** What the guards saw when the plan was saved; null for a plan saved before 4741. */
  check: PushCheck | null
}

export interface PushPlanStore {
  store: string
  region: string
  units: number
  sentQty: number
  drawn: boolean
  waveCodes: string
  releaseDay: string
  lines: PushPlanStoreLine[]
}

/** A push plan (`PushPlanView`); `items` and `stores` are empty in a list. */
export interface PushPlan {
  pushPlanId: string
  extraOrderId: string
  name: string
  basis: string
  rule: PushRule | null
  warehouse: string
  storageLocation: string
  reason: string
  /** Draft | Approved | Drawn | Cancelled. */
  state: string
  author: string
  addedTime: string
  updatedTime: string
  approvedBy: string
  approvedTime: string
  cancelledBy: string
  cancelledTime: string
  drawnTime: string
  storeCount: number
  drawnStores: number
  lineCount: number
  units: number
  drawnLines: number
  items: PushPlanItem[]
  guards: PushGuardSettings | null
  /** The guards turned off on this plan — shown to the approver before Approve. */
  guardsOff: string[]
  /** The warehouse's order between the order types when it is short; null from a server before it ([] = parity). */
  priority: string[] | null
  stores: PushPlanStore[]
}

/** `GET DemandPlanning/Pushes?state=&warehouse=&page=&pageSize=`. */
export interface PushPlanPage {
  total: number
  page: number
  pageSize: number
  plans: PushPlan[]
}

/** `GET DemandPlanning/Pushes/Matrix`: the matrix copy the rule reads (null before the first), and the choices. */
export interface PushMatrix {
  copy: {
    copyId: string
    night: string
    finishedTime: string
    storeClusters: number
    itemGrades: number
    itemListLines: number
  } | null
  clusters: number[]
  regions: string[]
}

/** One upload row at fault (`PushUploadProblem`); `field` = store | item | qty | duplicate. */
export interface PushUploadProblem {
  row: number
  field: string
  value: string
  message: string
}

/** One measured push (`PushMeasureView`). */
export interface PushMeasure {
  pushPlanId: string
  extraOrderId: string
  name: string
  warehouse: string
  state: string
  approvedTime: string
  drawnTime: string
  measuredTime: string
  measureWeek: string
  measureFrom: string
  measureTo: string
  stores: number
  unitsSent: number
  unitsSold: number
  /** 0..1. */
  share: number
  reading: string
}

/** `GET DemandPlanning/Pushes/Measures?warehouse=&reading=&page=&pageSize=`. */
export interface PushMeasurePage {
  total: number
  page: number
  pageSize: number
  /** The share under which a push reads `OnShelf`. */
  threshold: number
  status: string
  error: string
  plans: PushMeasure[]
}

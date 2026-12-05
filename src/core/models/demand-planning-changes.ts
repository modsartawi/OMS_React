// Demand planning — change requests (BackOffice spec 4715): the ONE model of a change to the masters, shared by every page
// that proposes one (oms 1031 blocks and uplifts, oms 1032 item lists and cover settings) and the change-request pages that
// decide and measure them (oms 1033). Camel case of the server's classes, as it ships them.
//
// - `POST DemandPlanning/Masters/Changes` (`DpProposal` -> `DpChangeRequest`), `BackOfficeScreen[DemandPlanningMasters, 01]`;
// - `GET DemandPlanning/Masters/Changes?state=&page=&pageSize=` (`DpChangeRequestPage`) and `GET .../Changes/{requestId}`, view
//   `DemandPlanning:03`;
// - `POST .../Changes/{requestId}/Approve` and `/Refuse` (`{ reason }`), `DemandPlanningMasters:02` (+ `06` for a request whose
//   approver is `category`; without it a bare 403) — ticket 4730;
// - `effect` on every request read, `POST .../Changes/{requestId}/Effect` (view) to compute it again — ticket 4731;
// - `GET .../Changes/Measured?status=measured|failed&page=&pageSize=` (`DpMeasuredPage`), view — ticket 4734.
// All behind `DemandPlanning:Masters:Changes`: a 404 where it is off.

/** The actions of a change request (`DpChangeActions`). */
export const CHANGE_ACTIONS = ['add', 'end', 'change'] as const
export type ChangeAction = (typeof CHANGE_ACTIONS)[number]

/** `DpChangeStates`. */
export const CHANGE_STATES = ['waiting', 'approved', 'refused'] as const
export type ChangeState = (typeof CHANGE_STATES)[number]

/** The kinds of change (`DpChangeKinds`): which master a request changes. */
export const CHANGE_KINDS = ['Block', 'Uplift', 'Activity', 'List', 'Setting'] as const

/** Who approves (`DpApprovers`): the lead under the store threshold, the category manager above. */
export const APPROVERS = ['lead', 'category'] as const

/** The refusals of the decide and effect routes (`DemandPlanningChangeRefusal`, 400). */
export const CHANGE_REFUSALS = ['DP-CR-NOT-FOUND', 'DP-CR-REASON', 'DP-CR-INVALID', 'DP-CR-OWN-REQUEST', 'DP-CR-DECIDED'] as const

/** A rule as a request carries it: one row of `dbo.DpRule`, with the request that proposed it (`''` = imported). */
export interface DpRequestRule {
  ruleId: string
  kind: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  /** The first day in force; `1900-01-01` = since always (imported). */
  fromDate: string
  /** The last day in force, inclusive; `9999-12-31` = no end. */
  toDate: string
  value: number
  reason: string
  /** `imported` | `request`. */
  origin: string
  createdBy: string
  addedTime: string
  requestId: string
}

/** `DpEffectStates` (ticket 4731). */
export const EFFECT_STATES = ['waiting', 'running', 'done', 'failed'] as const

/**
 * What the request does to the next order (`DpChangeEffect`, ticket 4731): units and value of the stores computed — on a
 * sample when `sampled` (`storesComputed` of `storesInScope`).
 */
export interface DpChangeEffect {
  state: string
  error: string
  day: string
  computedTime: string
  attempts: number
  unitsWithout: number
  unitsWith: number
  unitsAdded: number
  unitsRemoved: number
  valueAdded: number
  valueRemoved: number
  storesInScope: number
  storesComputed: number
  storesMore: number
  storesLess: number
  storesUnchanged: number
  storesWithoutRun: number
  warehouseUnitsAdded: number
  warehouseUnitsHeld: number
  /** 0-1 of the units added the warehouse's stock covers; null when nothing is added. */
  warehouseShare: number | null
  sampled: boolean
}

/** A change request (`DpChangeRequest`). Dates are local stamps; `0001-01-01…` = none. */
export interface DpChangeRequest {
  requestId: string
  /** `DpChangeKinds`. */
  changeKind: string
  /** `add` | `end` | `change`. */
  action: string
  /** `waiting` | `approved` | `refused`. */
  state: string
  reason: string
  storesInScope: number
  /** `lead` | `category`. */
  approver: string
  targetRuleId: string
  /** An `end`'s or a `change`'s new last day of the target. */
  endDate: string
  createdBy: string
  addedTime: string
  decidedBy: string
  decidedTime: string
  refusalReason: string
  rules: DpRequestRule[]
  /** The rule an `end` or a `change` acts on; null for `add`. */
  target: DpRequestRule | null
  /** Ticket 4731; absent from a server older than it. */
  effect?: DpChangeEffect | null
}

export interface DpChangeRequestPage {
  total: number
  page: number
  pageSize: number
  requests: DpChangeRequest[]
}

/** One rule a request adds (`DpRuleDraft`). `toDate` absent or null = no end. */
export interface DpRuleDraft {
  kind: string
  storeScope: string
  storeKey: string
  itemScope: string
  itemKey: string
  fromDate: string
  toDate?: string | null
  value: number
}

/** A proposed change (`DpProposal`), the body of `POST DemandPlanning/Masters/Changes`. */
export interface DpProposal {
  action: ChangeAction
  reason: string
  rules: DpRuleDraft[]
  targetRuleId?: string
  endDate?: string
}

/** `DpMeasureReadings` (ticket 4734); `''` with a `note` when it cannot be read. */
export const MEASURE_READINGS = ['sold-more', 'no-change', 'stock-without-sales'] as const
export const MEASURE_NOTES = ['no-peers', 'no-data', 'no-history'] as const
export const MEASURE_STATUSES = ['measured', 'failed'] as const

/** An approved change measured eight weeks on against peer stores (`DpChangeMeasure`). Changes are fractions (0.25 = +25 %). */
export interface DpChangeMeasure {
  status: string
  effectiveDay: string
  beforeFrom: string
  beforeTo: string
  afterFrom: string
  afterTo: string
  measuredTime: string
  scopeStores: number
  peerStores: number
  salesChangeScope: number | null
  salesChangePeers: number | null
  salesVsPeers: number | null
  stockDaysChangeScope: number | null
  stockDaysChangePeers: number | null
  stockDaysVsPeers: number | null
  reading: string
  note: string
  attempts: number
  error: string
}

export interface DpMeasuredRequest {
  request: DpChangeRequest
  measure: DpChangeMeasure
}

export interface DpMeasuredPage {
  total: number
  page: number
  pageSize: number
  requests: DpMeasuredRequest[]
}

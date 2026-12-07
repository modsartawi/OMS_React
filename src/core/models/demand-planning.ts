/**
 * Demand planning (BackOffice spec 4700): the wire shapes of SIS.Api's `DemandPlanning/*` doors, as the server ships them
 * (camelCase of `DemandPlanningRuns` / `RunView` / `RunStoreView` / `RunWarehouseView`, ticket 4703).
 */

import type { TypedLine } from './demand-planning-other-orders'

/** The two orders MRP Process calculates. */
export const ORDER_KINDS = ['regular', 'direct'] as const
export type OrderKind = (typeof ORDER_KINDS)[number]

/** A store's state in a run, and a run's (a run is `running` while one store is open, `done` when all are closed). */
export const RUN_STATUSES = ['waiting', 'running', 'done', 'failed'] as const
export type RunStatus = (typeof RUN_STATUSES)[number]

export interface RunStore {
  store: string
  status: RunStatus | string
  lines: number
  attempts: number
  /** Why the store's last attempt failed; '' when it did not. Server text, shown as data. */
  error: string
}

export interface Run {
  runId: string
  /** `yyyy-MM-dd`. */
  day: string
  orderKind: OrderKind | string
  warehouse: string
  storageLocation: string
  orderNumber: string
  startedBy: string
  status: RunStatus | string
  addedTime: string
  /** `0001-01-01T00:00:00` while running. */
  finishedTime: string
  storeCount: number
  waiting: number
  running: number
  done: number
  failed: number
  lines: number
  /** oms 1034 (BackOffice 4732): the warehouse's masters mode when the run started (`Off` | `Shadow` | `On`); absent before 4732. */
  mastersMode?: string
  /** Spec 4791 ticket 4793: the warehouse's average mode when the run started (`Off` | `Shadow` | `On`); absent before it. */
  averageMode?: string
  /** Spec 4791 ticket 4796: the warehouse's slow-items mode when the run started; absent before it. */
  slowItemsMode?: string
  /** Only on `GET DemandPlanning/Runs/{runId}`; empty on the day's list. */
  stores: RunStore[]
}

export interface RunStorageLocation {
  storageLocation: string
  description: string
}

export interface RunWarehouse {
  warehouse: string
  storageLocations: RunStorageLocation[]
}

export interface StartRunBody {
  orderKind: OrderKind
  warehouse: string
  storageLocation: string
  stores: string[]
}

/** The machine codes a start is refused with (`DemandPlanningRunRefusal`); the refusal's data carries `{ code, stores }`. */
export const RUN_REFUSALS = [
  'DP-RUN-KIND',
  'DP-RUN-STORES',
  'DP-RUN-WAREHOUSE',
  'DP-RUN-SLOC',
  'DP-RUN-UNKNOWN-STORES',
  'DP-RUN-CLOSED-STORES',
  'DP-RUN-TAKEN',
  'DP-RUN-SERIAL',
  'DP-RUN-NOT-FOUND',
] as const

/** A store of a run's order (`GET DemandPlanning/Runs/{runId}/Order`, ticket 4704). */
export interface RunOrderStore {
  store: string
  lines: number
  units: number
  /** oms 1024 (BackOffice 4721): the warehouse's open-order switch when the store was worked; `''` (or absent) before 4721. */
  openOrderMode?: string
  /** oms 1024: today's units, nothing on the way counted. */
  desktopUnits?: number
  /** oms 1024: the units with the open orders subtracted. */
  reducedUnits?: number
}

/** A line of a store's order, with what it was checked against. */
export interface RunOrderLine {
  item: string
  description: string
  storageLocation: string
  averageSale: number
  stock: number
  reorderPoint: number
  fillUpLevel: number
  packageSize: number
  /** What the order (and its file) carries. */
  quantity: number
  /** oms 1024 (BackOffice 4721): `Off` | `Shadow` | `On`; `''` (or absent) for a run before 4721. */
  openOrderMode?: string
  /** oms 1024: ordered in SAP and not yet issued, inside the age limit, that the line counted (0 when Off). */
  openOrderQty?: number
  /** oms 1024: today's quantity, nothing on the way counted. */
  desktopQuantity?: number
  /** oms 1024: the quantity with `openOrderQty` (and, BackOffice 4751, `transferQty`) subtracted, rounded to packs after. */
  reducedQuantity?: number
  /** oms 1040 (BackOffice 4751): what approved store transfers have on their way to the store (0 when Off or none). */
  transferQty?: number
  /** oms 1040: the giving store code(s), comma-separated; '' when none. */
  transferFrom?: string
  /** oms 1040: the trip id(s) bringing it, comma-separated; '' when none. */
  transferTrips?: string
  /** Review fix (BackOffice 4751): each trip on its way with its giving store and quantity, oldest first. Absent from an older server. */
  transfers?: RunOrderTransfer[]
}

/** One approved trip on its way to an order line's store (BackOffice `RunOrderTransferView`). `qty` is 0 on a run before the fix. */
export interface RunOrderTransfer {
  from: string
  tripId: string
  qty: number
}

/** `GET DemandPlanning/Runs/{runId}/Order/{store}?page=&pageSize=`. */
export interface RunOrderPage {
  store: string
  total: number
  page: number
  pageSize: number
  lines: RunOrderLine[]
}

/** A planner's saved store list (`DemandPlanning/StoreLists`); only its owner sees it. */
export interface StoreList {
  listId: string
  name: string
  stores: string[]
  updatedTime: string
}

export interface StoreListBody {
  name: string
  stores: string[]
}

// ---- the release (oms 1020, BackOffice 4706 / 4708) ----------------------------------------------------------------------

/** A warehouse's release switch, `DemandPlanning:Release:<warehouse>`: `Off` means no release from the web there. */
export const RELEASE_MODES = ['Off', 'Shadow', 'On'] as const
export type ReleaseMode = (typeof RELEASE_MODES)[number]

/** What happened to an order line (`DpOutcomes`). `Skipped` (spec 4716 / 4741): a push line a guard skipped — not unmet. */
export const OUTCOMES = ['Pending', 'Sent', 'SentDifferentQuantity', 'SentReduced', 'NotSent', 'Skipped'] as const

/** Why a line was not sent, or not sent in full (`DpReasons`, in the server's order). */
export const REASONS = [
  'NoStockAnywhere',
  'NoStockAtSupplyingWarehouse',
  'SharedShortStock',
  'OnExcludedList',
  'Blocked',
  'ZeroedByPercentage',
  'CountLock',
  'Unexplained',
  // Spec 4716 / 4739: short stock a higher order type took first (the nearest higher tier that took any).
  'TakenByUrgent',
  'TakenByOpening',
  'TakenByRegular',
  'TakenByPush',
  // Spec 4716 / 4741: a push guard skipped or reduced the line (`DpPushGuardReasons`).
  'PushBlocked',
  'PushCoverAboveCeiling',
  'PushShelfMaximum',
  // Spec 4802 / 4808: the store-item is on the dead-stock list (a push, and an opening order at the draw).
  'PushDeadStock',
] as const

/** How a warehouse's release removes lines (`DpReleaseMethods`) and shares short stock (`DpSharingRules`). */
export const RELEASE_METHODS = ['Parity', 'Warehouse'] as const
export const SHARING_RULES = ['NeedFirst', 'Proportional', 'Off'] as const

/** `GET DemandPlanning/Runs/{runId}/Release`: the warehouse's switch now, and the run's release once there is one. */
export interface Release {
  runId: string
  warehouse: string
  storageLocation: string
  mode: ReleaseMode | string
  method: string
  sharing: string
  /** The order types' priority the release used when short (BackOffice 4739, normalized comma list); '' at parity, absent before. */
  priority?: string
  released: boolean
  releaseId: string
  waveCode: string
  releasedBy: string
  addedTime: string
  lines: number
  sent: number
  removed: number
  /** Lines not sent in full, per reason. */
  reasons: Record<string, number>
  fileName: string
}

/** One line of a release: what was asked, what is sent, and why not all of it. */
export interface ReleaseLine extends TypedLine {
  store: string
  item: string
  material: string
  sentMaterial: string
  askedQty: number
  percent: number
  sentQty: number
  lineType: string
  outcome: string
  reason: string
  stockAtWarehouse: number
  share: number
  otherWarehouse: string
  stockOtherWarehouse: number
}

/** `GET DemandPlanning/Runs/{runId}/Release/Lines`. */
export interface ReleaseLinePage {
  total: number
  page: number
  pageSize: number
  lines: ReleaseLine[]
}

/** `POST DemandPlanning/Runs/{runId}/Release/Preview`: the release as it would be, and its first removed lines. */
export interface ReleasePreview {
  release: Release
  removedTotal: number
  removed: ReleaseLine[]
}

/** The refusal codes of a release (`DemandPlanningReleaseRefusal`). */
export const RELEASE_REFUSALS = [
  'DP-REL-OFF',
  'DP-REL-NOT-FOUND',
  'DP-REL-KIND',
  'DP-REL-RUNNING',
  'DP-REL-EMPTY',
  'DP-REL-WAVE',
  'DP-REL-COUNT-LOCK',
  'DP-REL-SUPPLY-CHAIN',
  'DP-REL-SAP',
  'DP-REL-DONE',
  'DP-REL-NOT-RELEASED',
] as const

// ---- the comparison (BackOffice 4709) -----------------------------------------------------------------------------------

export const COMPARISON_KINDS = ['OnlyOurs', 'OnlyTheirs', 'QuantityDifference'] as const

export interface ComparisonLine {
  store: string
  item: string
  kind: string
  ourQty: number
  theirQty: number
  reason: string
  explained: boolean
  sapDocuments: string
}

/** `GET DemandPlanning/Comparison?warehouse=&day=`. */
export interface Comparison {
  warehouse: string
  day: string
  releaseId: string
  runId: string
  mode: string
  method: string
  ourLines: number
  theirLines: number
  same: number
  onlyOurs: number
  onlyTheirs: number
  quantityDifferences: number
  unexplained: number
  lines: ComparisonLine[]
}

// ---- a run on the new masters beside the old (oms 1034, BackOffice 4732 / 4733) ------------------------------------------

/** `DpMasterModes`: read when a run starts and kept on it. Anything else is `Off`. */
export const MASTERS_MODES = ['Off', 'Shadow', 'On'] as const

/** `DpMasterDifferenceKinds`: the two `ruleKind`s that are not a rule's kind. */
export const DIFFERENCE_FAILED = 'failed'
export const DIFFERENCE_EXCLUDED_LIST = 'excluded-list'

/** One line whose quantity differs between the desktop's masters and the new ones (`DpMasterDifferenceRow`). */
export interface MasterDifference {
  store: string
  /** `''` on a `failed` row: the store's rules could not be read, the reason in `note`. */
  item: string
  description: string
  desktopQty: number
  mastersQty: number
  /** The rule that made the difference; `''` when the matrix decided, or none explains it. */
  ruleId: string
  /** The rule's change request (BackOffice review fix 6); `''` for an imported rule, or no rule. */
  requestId: string
  /** A rule kind (`CoverDays`…, `Block`, `Uplift`, `List`), `failed` or `excluded-list`. */
  ruleKind: string
  note: string
  /** 4733: the excluded list would remove this line (recorded by a Shadow run's release in warehouse mode). */
  onExcludedList: boolean
  /** 4733: the warehouse's stock of the item at the release. */
  stockAtWarehouse: number
}

/** `GET DemandPlanning/Runs/{runId}/MasterDifferences?store=&page=&pageSize=` (`DpMasterDifferenceView`). */
export interface MasterDifferenceView {
  runId: string
  day: string
  warehouse: string
  mode: string
  total: number
  failedStores: number
  page: number
  pageSize: number
  rows: MasterDifference[]
}

// ---- unmet demand (BackOffice 4710) -------------------------------------------------------------------------------------

export interface UnmetDay {
  day: string
  warehouse: string
  lines: number
  units: number
  value: number
  otherWarehouseHadStock: number
}

export interface UnmetStoreShare {
  store: string
  storeName: string
  lines: number
  units: number
  value: number
}

export interface UnmetItem {
  item: string
  description: string
  lines: number
  stores: number
  units: number
  value: number
  topStores: UnmetStoreShare[]
}

/** `GET DemandPlanning/Unmet?from=&to=&warehouse=&top=`. */
export interface UnmetSummary {
  from: string
  to: string
  warehouse: string
  days: UnmetDay[]
  topItems: UnmetItem[]
}

/** `GET DemandPlanning/Unmet/OtherWarehouse`: an unmet line another warehouse held the stock for. */
/** An unmet line; its order type (`TypedLine`) once the server sends it (BackOffice follow-up of oms 1035's review). */
export interface UnmetLine extends TypedLine {
  day: string
  store: string
  item: string
  description: string
  qty: number
  value: number
  warehouse: string
  reason: string
  otherWarehouse: string
}

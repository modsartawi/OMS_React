/**
 * Demand planning (BackOffice spec 4700): the wire shapes of SIS.Api's `DemandPlanning/*` doors, as the server ships them
 * (camelCase of `DemandPlanningRuns` / `RunView` / `RunStoreView` / `RunWarehouseView`, ticket 4703).
 */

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
  quantity: number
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

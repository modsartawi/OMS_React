/**
 * Dead stock (oms 1051, BackOffice spec 4802): the wire types of SIS.Api's `DemandPlanning/DeadStock*` doors, as the built
 * backend answers them (BackOffice `DeadStockReads.cs`, `DeadStockReturns.cs`, `ReturnSends.cs`). camelCase, local
 * wall-clock stamps (`null` = it has not happened), money at cost in SAR, lists never null once read through the
 * feature's `api.ts`.
 *
 * In core because the command center links to these pages and reads the same states (oms 1052).
 */

// ── The list ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** `DpDeadRoutes`: the routes in the order the night tries them; `leave` = nothing is proposed, the reason says why. */
export const DEAD_ROUTES = ['transfer', 'return', 'markdown', 'leave'] as const
export type DeadRoute = (typeof DEAD_ROUTES)[number]

/** `DpDeadReasons` a ROUTE PART carries: why the route took those units. */
export const DEAD_PART_REASONS = [
  // Transfer (BackOffice 4804): a trip a person can approve; an approved trip whose stock is still in the store.
  'transferproposed',
  'transferonitsway',
  // Return (4805): the chain sells it and no nearby store needs it.
  'chainsells',
  // Mark-down list (4809): the category manager's mark.
  'markmarkdown',
  'marksupplier',
  'markwriteoff',
  'markkeep',
] as const

/** `DpDeadReasons` the units NO route took carry (`openReason`, and `reason` while the line's route is `leave`). */
export const DEAD_LEAVE_REASONS = [
  'undervalue',
  'nocost',
  'noroute',
  'transferonitsway',
  'shelflife',
  'excludedgroup',
  'openreturn',
  'chaindoesnotsell',
  'returnbelowminimum',
  'returnwaiting',
  'notcarried',
  'returnsoff',
  'notinpilot',
  'returnrefused',
  'returnlapsed',
  'sellsnowhere',
] as const

/** `DpDeadTotals`. */
export interface DeadTotals {
  lines: number
  units: number
  value: number
}

/** `DpDeadRouteTotal`: one per route, in `DEAD_ROUTES`' order; the four values add up to the total. */
export interface DeadRouteTotal {
  route: string
  lines: number
  qty: number
  value: number
}

/**
 * `DpDeadPartView`: what one route took of a line. `refId` is the trip (transfer), the return (return) or the mark
 * (markdown); `refStore` the receiving store or the warehouse; `refState` that thing's state as the night read it.
 */
export interface DeadPart {
  route: string
  reason: string
  qty: number
  value: number
  refId: string
  refLine: string
  refStore: string
  refState: string
}

/** `DpDeadLineView`: one store-item on the list. */
export interface DeadLine {
  store: string
  item: string
  itemName: string
  category: string
  units: number
  /** At cost. 0 with `isCostMissing`. */
  value: number
  isCostMissing: boolean
  /** null = never since the sales history starts (`neverSold`). */
  daysSinceLastSale: number | null
  neverSold: boolean
  otherStoresSelling30d: number
  firstSeenDead: string
  nightsDead: number
  /** The FIRST route that took any of it (`leave` while none did), and that part's reason. Read `parts` for the rest. */
  route: string
  reason: string
  /** The units no route took, and why they are left ('' when 0). */
  openQty: number
  openReason: string
  parts: DeadPart[]
}

/** `AnalyticsLabel`: a sentence in both languages (the reader's band). */
export interface DeadBand {
  en: string
  ar: string
}

/** `DpDeadViewTop`: what both list answers say first. */
export interface DeadTop {
  /** The day the list is of; null = no night has built one yet (not an error). */
  day: string | null
  builtOn: string | null
  /** The newest night's status (`done`, `waiting`, `running`, `failed`, '' = none) and why it failed. */
  nightStatus: string
  nightError: string
  minLineValue: number
  /** The switches: a route that is off routes nothing, and the page says so once. */
  transferRouteOn: boolean
  returnsOn: boolean
  stopSourceOn: boolean
  /** The reader holds an approve grant (which returns they may decide is each return's own `canApprove`). */
  canApprove: boolean
  canMark: boolean
  /** The reader sees only their stores. */
  restricted: boolean
  band: DeadBand | null
}

/** `DpDeadStoreRow`. */
export interface DeadStoreRow {
  store: string
  storeName: string
  region: string
  lines: number
  units: number
  value: number
  /** The value no route took. */
  openValue: number
}

/** `DpDeadRegionView`. */
export interface DeadRegion {
  region: string
  stores: number
  lines: number
  units: number
  value: number
  byRoute: DeadRouteTotal[]
}

/** `DpDeadSummaryView` — `GET DemandPlanning/DeadStock/Stores?region=`. */
export interface DeadSummary extends DeadTop {
  regionFilter: string
  total: DeadTotals & { stores: number }
  byRoute: DeadRouteTotal[]
  regions: DeadRegion[]
  /** The largest value first; only the stores the reader may see. */
  stores: DeadStoreRow[]
}

/** `DpDeadStoreView` — `GET DemandPlanning/DeadStock/Stores/{store}?route=&page=&pageSize=`. */
export interface DeadStoreList extends DeadTop {
  store: string
  storeName: string
  region: string
  city: string
  /** Over ALL the store's lines: the figure that equals the command center's. */
  total: DeadTotals
  byRoute: DeadRouteTotal[]
  routeFilter: string
  page: number
  pageSize: number
  /** The lines matching `route` (the pages count over it). */
  totalLines: number
  lines: DeadLine[]
}

// ── Returns to the warehouse ───────────────────────────────────────────────────────────────────────────────────────

/** `DpReturnStates.All`. */
export const RETURN_STATES = [
  'proposed',
  'approved',
  'sent',
  'sendfailed',
  'waiting',
  'confirmed',
  'issued',
  'received',
  'refused',
  'storerefused',
  'lapsed',
  'unanswered',
] as const
export type ReturnState = (typeof RETURN_STATES)[number]

/** `DpReturnLineStates`. */
export const RETURN_LINE_STATES = ['kept', 'removed', 'refused', 'storerefused', 'lapsed'] as const

/** `DpReturnRefusalReasons.All` (decision B5); `other` needs a note. */
export const RETURN_REFUSAL_REASONS = ['store-will-sell', 'warehouse-will-not-take', 'near-expiry', 'figures-wrong', 'other'] as const

/** `DpReturnRefusalReason`: a choice of the refuse dialog, as the list answer sends it. */
export interface ReturnRefusalReason {
  code: string
  nameEn: string
  nameAr: string
  needsNote: boolean
}

/** `DpReturnLineView`. */
export interface ReturnLine {
  lineId: string
  item: string
  itemName: string
  storageLocation: string
  qty: number
  unitCost: number
  value: number
  /** The first batch to expire; null = the item has no batches at the store. */
  expiry: string | null
  reason: string
  storesSelling30d: number
  daysSinceLastSale: number | null
  /** `RETURN_LINE_STATES`; `removed` is true for any state but `kept`. */
  state: string
  removed: boolean
  closedAt: string | null
  confirmedQty: number
  issuedQty: number
  receivedQty: number
}

/** `DpReturnView`: one return of a store to its supplying warehouse. */
export interface DeadReturn {
  returnId: string
  store: string
  storeName: string
  region: string
  warehouse: string
  day: string
  proposedOn: string
  updatedOn: string
  /** The KEPT lines: how many, their units, their value at cost. */
  rows: number
  qty: number
  value: number
  state: string
  /** The server's: proposed, the send switch on, and THIS reader may decide it (their region, never their own store). */
  canApprove: boolean
  /** The send failed and this reader may send it again (or refuse it). */
  canResend: boolean
  pollError: string
  decidedBy: string
  decidedAt: string | null
  refusalReasonCode: string
  refusalNote: string
  removedRows: number
  sentAt: string | null
  drsDraftId: number
  drsState: string
  sapDocument: string
  issuedAt: string | null
  receivedAt: string | null
  /** The day a sent return lapses when the store has not issued it; null when it is not waiting for the store. */
  lapsesOn: string | null
  closedAt: string | null
  storeRefusalReason: string
  sendError: string
  /** On one return; empty in the list. */
  lines: ReturnLine[]
}

/** `DpReturnListView` — `GET DemandPlanning/DeadStock/Returns?region=&store=&state=&page=&pageSize=`. */
export interface ReturnList {
  /** Approving and sending exist (`DemandPlanning:DeadStock:Returns:Send`). */
  sendOn: boolean
  regionFilter: string
  storeFilter: string
  stateFilter: string
  restricted: boolean
  total: number
  totalValue: number
  page: number
  pageSize: number
  reasons: ReturnRefusalReason[]
  returns: DeadReturn[]
}

/** `DpStoreReturnAnswer` — `GET DemandPlanning/DeadStock/Stores/{store}/Return`: null = none proposed or on its way. */
export interface StoreReturn {
  store: string
  return: DeadReturn | null
}

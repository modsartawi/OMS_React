/**
 * Dead stock (oms 1051, BackOffice spec 4802): the wire types of SIS.Api's `DemandPlanning/DeadStock*` doors, as the built
 * backend answers them (BackOffice `DeadStockReads.cs`, `DeadStockReturns.cs`, `ReturnSends.cs`). camelCase, local
 * wall-clock stamps (`null` = it has not happened), money at cost in SAR, lists never null once read through the
 * feature's `api.ts`.
 *
 * In core because the command center links to these pages and reads the same states (oms 1052).
 */

// ── The list ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A code of a known list, or `unknown`: a code this build does not know is never printed raw (its words are looked up
 * by the key returned here, and every list of words has `unknown`).
 */
export function known<T extends string>(list: readonly T[], code: string | null | undefined): T | 'unknown' {
  return (list as readonly string[]).includes(code ?? '') ? (code as T) : 'unknown'
}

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
  // What is left of a line after the whole units went: a return is built in whole units only.
  'notwholeunit',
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
 * `refStateNow` is the trip's (`TRIP_STATES`) or the return's (`RETURN_STATES`) state at the moment of the read: the
 * night's goes stale as soon as a person decides. '' = the trip or the return no longer exists; a mark's is the mark.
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
  refStateNow: string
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
  /** The reader holds the approve grant, `:02` (which returns they may decide is each return's own `canApprove`). */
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
  /**
   * The store's one return that is not final (proposed, or decided and on its way) and its state, both as they stand at
   * the moment of the read; '' = the store has none, or the returns are switched off.
   */
  openReturnId: string
  openReturnState: string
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
  /**
   * Which build of the return this answer shows: opaque. An approval sends it back unchanged; the night rebuilds a
   * proposed return in place, and an approval of an older build is refused (`DP-RETURN-CHANGED`).
   */
  version: string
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
  /** When it lapsed (the store did not issue it in time); null unless `state` is `lapsed`. */
  lapsedAt: string | null
  closedAt: string | null
  storeRefusalReason: string
  sendError: string
  /** On one return; empty in the list. */
  lines: ReturnLine[]
  /** The refuse dialog's choices, on the answers of ONE return; null inside the list, which carries them once at its top. */
  reasons: ReturnRefusalReason[] | null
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

// ── The ledger (oms 1052; BackOffice 4810, `DeadStockLedgerReads.cs`) ──────────────────────────────────────────────

/** `DpDeadLedgerBy`: what the ledger is read for. */
export const LEDGER_BY = ['chain', 'region', 'store'] as const
export type LedgerBy = (typeof LEDGER_BY)[number]

/**
 * `DpDeadLedgerWeek`: seven nights ending `weekEnding`, at cost in SAR. The server keeps
 * `opening + entered - sold - transferred - returned - writtenDown - other = closing` on every row; the web prints the
 * row and computes nothing.
 */
export interface DeadLedgerWeek {
  weekEnding: string
  /** The nights of the week the ledger ran (7 = a whole week). */
  nights: number
  opening: number
  entered: number
  sold: number
  transferred: number
  returned: number
  writtenDown: number
  other: number
  closing: number
  /** A night of the week started the ledger (again): the opening is that night's value, not the week before's closing. */
  hasBaseline: boolean
}

/** `DpDeadLedgerMeasures`: the two eight-week measures over the weeks shown. A share is null until something was measured. */
export interface DeadLedgerMeasures {
  transferSoldShare: number | null
  transfersMeasured: number
  transferReceivedQty: number
  transferSoldQty: number
  returnReissuedShare: number | null
  returnsMeasured: number
  returnLinesMeasured: number
  returnReturnedQty: number
  returnReissuedQty: number
}

/** `DpDeadLedgerChild`: a region of the chain (`key` '' = no region) or a store of a region. */
export interface DeadLedgerChild {
  key: string
  name: string
  value: number
  lines: number
  /** null when the ledger holds no night four weeks before. */
  change4w: number | null
  entered4w: number
  left4w: number
}

/** `DpDeadLedgerView` — `GET DemandPlanning/DeadStock/Ledger?by=chain|region|store&key=&weeks=13`. */
export interface DeadLedger {
  by: string
  key: string
  name: string
  /** The ledger's newest night; null = it has none yet (everything else is empty). */
  day: string | null
  /** The current list's day: later than `day` when the ledger did not run for it. */
  listDay: string | null
  restricted: boolean
  band: DeadBand | null
  value: number
  lines: number
  units: number
  /** null while unknown, never 0. */
  change4w: number | null
  /** The night `change4w` and every child's are measured from; null whenever `change4w` is. */
  referenceDay: string | null
  /** false: `writtenDown` is 0 everywhere and such exits are in `other`. */
  writeDownsConfigured: boolean
  /** false: the newest night could not read the stores' sales (nothing counts as sold that night; it is in `other`). */
  salesRead: boolean
  /** The oldest first; weeks before the ledger's first night are left out. */
  weeks: DeadLedgerWeek[]
  measures: DeadLedgerMeasures
  /** The chain's regions or a region's stores, the largest value first; empty for a store. */
  children: DeadLedgerChild[]
}

// ── Items that sell nowhere (oms 1052; BackOffice 4809, `DeadStockSellsNowhereReads.cs`) ───────────────────────────

/** `DpSellsNowhere.Marks`: what a category manager decides for an item no store sells. A decision recorded, nothing more. */
export const DEAD_MARKS = ['markdown', 'supplier', 'writeoff', 'keep'] as const
export type DeadMark = (typeof DEAD_MARKS)[number]

/** `DpSellsNowhereTotals`. */
export interface SellsNowhereTotals {
  items: number
  units: number
  value: number
  unmarked: number
  unmarkedValue: number
}

/** `DpSellsNowhereRow`: one item that sells nowhere, with its current mark. */
export interface SellsNowhereItem {
  item: string
  itemName: string
  /** The C category whose manager's list it is on. */
  category: string
  categoryName: string
  /** The category profile's keys. */
  topCategory: string
  classB: string
  /** The category's manager: a user id ('' = nobody) and their name (null = unknown). */
  manager: string
  managerName: string | null
  supplier: string
  supplierName: string
  isDiscontinued: boolean
  /** The stores' stock, its value at cost and the stores holding it. */
  units: number
  value: number
  isCostMissing: boolean
  stores: number
  /** Beside the stores' figures, never added to them; null = SAP could not be read that night. */
  warehouses: number | null
  warehouseUnits: number | null
  /** null = never since the sales history starts (`neverSold`). */
  daysSinceLastSale: number | null
  lastSaleOn: string | null
  neverSold: boolean
  /** A `DEAD_MARKS` value; '' = not marked. */
  mark: string
  markId: string
  markNote: string
  markedBy: string
  markedByName: string | null
  markedAt: string | null
  /** The server's: the reader holds the mark grant AND the category is theirs or nobody's. */
  canMark: boolean
}

/** `DpSellsNowhereManager`: a manager with items on the list (`userId` '' = the categories nobody manages). */
export interface SellsNowhereManager extends SellsNowhereTotals {
  userId: string
  name: string | null
  categories: number
}

/** `DpSellsNowhereCategory`: a C category of the manager asked for. */
export interface SellsNowhereCategory extends SellsNowhereTotals {
  category: string
  categoryName: string
  manager: string
}

/** `DpSellsNowhereView` — `GET DemandPlanning/DeadStock/SellsNowhere?manager=&category=&topCategory=&classB=&mark=&page=&pageSize=`. */
export interface SellsNowhereList extends DeadTop {
  /** The current night ran this part; false with a day = built without it. */
  listed: boolean
  /** false: every `warehouses` / `warehouseUnits` is null. */
  warehouseStockRead: boolean
  /** Whose list: a user id, `none` or `all`. */
  manager: string
  managerName: string | null
  isMe: boolean
  categoryFilter: string
  topCategoryFilter: string
  classBFilter: string
  markFilter: string
  marks: string[]
  noteWidth: number
  /** EVERY item the filters match, not the page. */
  total: SellsNowhereTotals
  managers: SellsNowhereManager[]
  categories: SellsNowhereCategory[]
  page: number
  pageSize: number
  /** The largest value first. */
  items: SellsNowhereItem[]
}

/** `DpSellsNowhereHolder`: a store or a warehouse holding the item. */
export interface SellsNowhereHolder {
  kind: string
  code: string
  name: string
  region: string
  units: number
  value: number
  /** A store's own last sale; null = never, or a warehouse. */
  daysSinceLastSale: number | null
  /** A store's line's route and reason ('' for a warehouse). */
  route: string
  reason: string
}

/** `DpSellsNowhereHoldersView` — `GET DemandPlanning/DeadStock/SellsNowhere/{item}/Holders`. */
export interface SellsNowhereHolders {
  day: string | null
  item: string
  itemName: string
  restricted: boolean
  warehouseStockRead: boolean
  /** The stores, the largest value first; then the warehouses. */
  holders: SellsNowhereHolder[]
}

// ── What the command center shows of it (oms 1052; BackOffice 4809, 4810) ──────────────────────────────────────────

/** `DpDeadStoreCard` — `GET CommandCenter/StoreProfile/{store}/DeadStock`. */
export interface StoreDeadStock {
  store: string
  /** The current list's day; null = no list yet (every figure is 0). */
  day: string | null
  value: number
  lines: number
  units: number
  /** null with the ledger off, when it did not run for `day`, or with no night four weeks before. */
  change4w: number | null
  /** The night `change4w` is measured from; null whenever `change4w` is. */
  referenceDay: string | null
  openTransfers: { trips: number; rows: number; value: number }
  /**
   * null = the store has no open return. `state` is the return's state at the moment of the read: after a decision the
   * object stays, with the new state (`refused`, `received` … too), until the next night's list drops the part.
   */
  openReturn: { returnId: string; state: string; rows: number; value: number } | null
}

/** `DpSellsNowhereCategoryView` — `GET CommandCenter/Category/{category}/SellsNowhere?classB=`: the chain's figures. */
export interface CategorySellsNowhere extends SellsNowhereTotals {
  day: string | null
  listed: boolean
  category: string
  classB: string
}

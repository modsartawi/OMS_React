// Demand planning — store transfers (BackOffice spec 4717), as SIS.Api answers them. Dates are local wall clock, no zone;
// `null` = none. Every route is absent (404) unless `DemandPlanning:Home` and `DemandPlanning:Transfers` are both `X`.

/** `DpTransferCases`: a store about to run out, or another store's dead stock. */
export const TRANSFER_CASES = ['shortage', 'deadstock'] as const

/** One proposal: what a giver can move to a receiver for one item (BackOffice 4747 `DpTransferLine`, + 4748/4749). */
export interface TransferLine {
  proposalId: string
  /** 4749: the trip the proposal belongs to. */
  tripId: string
  case: string
  receiver: string
  receiverCity: string
  giver: string
  giverCity: string
  region: string
  item: string
  itemName: string
  warehouse: string
  /** The owed line (`DpOrderLineOutcome.OutcomeId`); '' for dead stock. */
  outcomeId: string
  needQty: number
  expectedStatus: string
  expectedOn: string | null
  runOutOn: string | null
  receiverStock: number
  receiverAverage: number
  receiverCover: number
  giverStock: number
  /** The giver's average sale a day; 0 = none. */
  giverAverage: number
  giverCover: number
  giverKeeps: number
  giverExcess: number
  giverReturnQty?: number
  giverOffer?: number
  expiry?: string | null
  packSize: number
  qty: number
  unitCost: number
  value: number
  isCostMissing: boolean
}

/** One store's proposals of the day (`by=receiver`: what it receives; `by=giver`: what it gives). */
export interface TransferStore {
  store: string
  city: string
  rows: number
  qty: number
  value: number
  lines: TransferLine[]
}

/** `GET DemandPlanning/Transfers?day=&by=receiver|giver&store=` (BackOffice 4747 `DpTransferDayView`). */
export interface TransferDay {
  day: string
  by: string
  store: string
  /** The day's transfer night: '' not started, waiting, running, done, failed. */
  nightStatus: string
  nightError: string
  stores: TransferStore[]
}

/**
 * `DpTransferTrip.State` (BackOffice 4749, 4750): the night's `proposed` | `belowminimum`, a person's `approved` | `refused`,
 * the send's `sent` | `sendfailed`, then DRS's `waiting` | `storerefused` | `expired` | `confirmed` | `issued` | `received`.
 * Review fixes 2026-12-05, both final: `unanswered` (DRS's poll closed without a final answer; `pollError` says why) and
 * `superseded` (a later night proposed the same need again; never approvable).
 */
export const TRIP_STATES = [
  'proposed',
  'belowminimum',
  'approved',
  'refused',
  'sent',
  'sendfailed',
  'waiting',
  'storerefused',
  'expired',
  'confirmed',
  'issued',
  'received',
  'unanswered',
  'superseded',
] as const

/** A trip's line (4749 `DpTransferLine` + 4750's DRS quantities; 0 until the state reaches them). */
export interface TransferTripLine extends TransferLine {
  /** DRS's line number; -1 = DRS refused the line and the trip went without it (the trip's `sendError` names it). */
  drsLine?: number
  confirmedQty?: number
  issuedQty?: number
  receivedQty?: number
}

/** One trip: the proposals of one giver to one receiver on a day (BackOffice 4749 `DpTransferTripView`, + 4750). */
export interface TransferTrip {
  tripId: string
  /** Review fix: the night that proposed it (`yyyy-MM-ddT00:00:00`). Absent from an older server. */
  day?: string
  /** 1 = the day's most valuable trip of its case. */
  rank: number
  case: string
  giver: string
  giverCity: string
  receiver: string
  receiverCity: string
  region: string
  /** `city` | `region`. */
  pairedBy: string
  rows: number
  qty: number
  value: number
  tripCost: number
  /** What the trip had to reach: the greater of the region's minimum and its trip cost. */
  minValue: number
  isBelowMinimum: boolean
  hasCostMissing: boolean
  /** One of `TRIP_STATES`. */
  state: string
  /** The server's approve/refuse gate (state `proposed`, not below the minimum). */
  canApprove: boolean
  decidedBy?: string
  decidedAt?: string | null
  decisionReason?: string
  sentAt?: string | null
  draftId?: number | null
  drsState?: string
  drsStateTime?: string | null
  sapDocument?: string
  receiptDocument?: string
  storeRefusalReason?: string
  sendError?: string
  sendAttempts?: number
  sendLastError?: string
  pollError?: string
  polledAt?: string | null
  lines: TransferTripLine[]
}

/** `GET DemandPlanning/Transfers/Trips?day=&store=&region=&case=` (BackOffice 4749 / 4752 `DpTransferTripDayView`). */
export interface TransferTripDay {
  day: string
  store: string
  region: string
  /** The case asked for; '' = every case. */
  case?: string
  /** BackOffice 4753: the dead-stock case is switched on (`DemandPlanning:Transfers:DeadStock`). Absent from an older server. */
  deadStock?: boolean
  /** Review fix: approve-and-send is on (`DemandPlanning:Transfers:Send`); off, Approve and Refuse are hidden. Absent = on. */
  send?: boolean
  /** Review fix: `open` for the followed trips across nights (`?state=open`), '' for a day's list. */
  state?: string
  nightStatus: string
  nightError: string
  count: number
  /** The trips worth their minimum, in any state, and their value. */
  proposed: number
  value: number
  trips: TransferTrip[]
}

/** BackOffice 4753: how a transfer's quantity sold at the receiver within eight weeks of its receipt reads. */
export const MEASURE_READINGS = ['sold', 'onshelf', 'notreceived'] as const

/** One item of a measured trip. `soldQty` is the receiver's whole sales of the item in the window; it may exceed `receivedQty`. */
export interface MeasuredLine {
  item: string
  receivedQty: number
  soldQty: number
  /** 0..1 (sold / received, capped). */
  share: number
  reading: string
}

/** One measured trip (BackOffice 4753). `soldQty` is the units of the transfer sold, capped per line. */
export interface MeasuredTrip {
  tripId: string
  day: string
  case: string
  giver: string
  receiver: string
  region: string
  receivedAt: string | null
  receiptDocument: string
  windowFrom: string | null
  windowTo: string | null
  measuredAt: string | null
  receivedQty: number
  soldQty: number
  share: number
  reading: string
  lines: MeasuredLine[]
}

/** A case's measured totals. */
export interface MeasuredTotal {
  case: string
  trips: number
  lines: number
  receivedQty: number
  soldQty: number
  share: number
  sold: number
  onShelf: number
  notReceived: number
}

/** `GET DemandPlanning/Transfers/Measured?from=&to=&store=&case=` (BackOffice 4753). `from`/`to` = the days measured. */
export interface TransferMeasured {
  from: string
  to: string
  store: string
  case: string
  /** The newest measure week's: waiting, running, done, failed. */
  status: string
  error: string
  count: number
  totals: MeasuredTotal[]
  trips: MeasuredTrip[]
}

// Wire shapes for the Pick support console's doors (BackOffice brief 2691, spec 2685, ADR 0085;
// doors 2687–2690). Field for field from the brief, which was written from the SHIPPED server
// code (`PickSupportWebEndpoints.cs`, `PickSupportModels.cs`); casing is the camelCase ASP.NET
// Core emits.
//
// ⚠️ Every time is LOCAL wall clock, shown as sent and never converted. A stamp that was never
// written arrives as the column's floor (`0001-01-01T00:00:00`, or any year ≤ 1900) and reads
// as the dash (`readStamp`, `@/core/pick-support/diagnosis`).
//
// The closed lists are string unions PLUS `string`, so a value the server learns later still
// parses. An unlisted verdict or hold reads as UNKNOWN (escalate), never as an error.

import type { DonorRequestModel } from '@/core/models/sd-document'

/** Keeps a union's literals in the editor's completion while accepting any string. */
type Open<T extends string> = T | (string & {})

/** Brief 2691 "Closed lists": the three stuck shapes. */
export const PICK_SUPPORT_SHAPES = [
  'DONOR_AT_OLD_ORDER_STORE',
  'STORE_CHANGE_NOT_FOLLOWED',
  'ENDED_STILL_HOLDS',
  /**
   * Spec 5019 (BackOffice 5021, oms 1075): a live pick whose goods reached the customer and that nobody invoiced for its
   * source's limit. Never expired; its one fix is an instruction (invoice it at the till), never a data fix. Keyed by
   * DOCUMENT in Stuck now: an approval pick has no delivery.
   */
  'DELIVERED_NOT_INVOICED',
] as const
export type PickSupportShape = Open<(typeof PICK_SUPPORT_SHAPES)[number]>

export const PICK_SUPPORT_VERDICTS = ['HEALTHY', 'STUCK', 'UNKNOWN'] as const
export type PickSupportVerdict = Open<(typeof PICK_SUPPORT_VERDICTS)[number]>

/** What a shape's fix does to each request or document it names. */
export const PICK_SUPPORT_ACTIONS = [
  'CLOSE_TRANSFERRED_OUT',
  'CANCEL',
  'PUT_BACK_OR_VOID',
  /** BackOffice 5021: DELIVERED_NOT_INVOICED's document — nothing is changed; the store invoices it at the till. */
  'INVOICE_AT_TILL',
] as const
export type PickSupportAction = Open<(typeof PICK_SUPPORT_ACTIONS)[number]>

/** The kinds of number a lookup key matched (`matchedBy`). */
export const PICK_SUPPORT_KEY_KINDS = [
  'ORDER',
  'DELIVERY',
  'TILL_TRANSACTION',
  'PICKING_DOCUMENT',
  'DONOR_REQUEST',
  /** Spec 3242 (BackOffice 3234): the key is a donor host's own key — one that is not a delivery. */
  'DONOR_HOST',
  'SERIAL',
  /** Spec 5019 (BackOffice 5026): an approval / prescription / episode number, an approval pick's own key or one its source carries. */
  'APPROVAL',
  /** BackOffice 5026: the printed receipt number of the NewPos sale that consumed a pick. */
  'RECEIPT',
  /** BackOffice 5026: the patient's national id. Its rows carry the mobile masked to its last four digits. */
  'PATIENT',
  /** BackOffice 5026: the customer's mobile. Its rows carry it masked to its last four digits. */
  'MOBILE',
] as const
export type PickSupportKeyKind = Open<(typeof PICK_SUPPORT_KEY_KINDS)[number]>

export const PICK_SUPPORT_HOLDS = ['LIVE_PICK', 'PUT_BACK_BASKET', 'CENTRAL_INVOICED', 'STUCK', 'UNKNOWN'] as const
export type PickSupportHold = Open<(typeof PICK_SUPPORT_HOLDS)[number]>

export const PICK_SUPPORT_TIMELINE_SOURCES = ['PICK_DOCUMENT', 'DONOR_REQUEST', 'DELIVERY_LOG'] as const
export type PickSupportTimelineSource = Open<(typeof PICK_SUPPORT_TIMELINE_SOURCES)[number]>

/** The refusal codes of the Pick support doors (brief 2691 "The envelope"). */
export const PICK_SUPPORT_CODES = {
  /** BackOffice 5025: the picking document does not exist (Attempts, Holds). */
  documentNotFound: 'PICK-00001',
  /** The delivery does not exist (Delivery, Fix). */
  notFound: 'PICK-00002',
  /** A blank key or delivery number; a shape that is not one of the three (all doors). */
  badInput: 'PICK-00003',
  /** The delivery is not, or no longer, in that shape — nothing was changed (Fix). */
  notInShape: 'PICK-00224',
  /** The fix has no reason or no complaint reference — nothing was changed (Fix, every repair). */
  blankReason: 'PICK-00225',
} as const

// ---------------------------------------------------------------------------
// GET PickSupport/Resolve?key= — any number to its deliveries
// ---------------------------------------------------------------------------

/** One delivery a lookup key resolved to, and why. */
export interface PickSupportResolvedDelivery {
  deliveryNo: string
  orderNo: string
  currentStore: string
  closeStatus: string
  matchedBy: PickSupportKeyKind[]
  /** The stuck shapes it is in now; empty when in none. Non-empty is the row's stuck marker. */
  shapes: PickSupportShape[]
  /**
   * BackOffice 5026: the order's customer mobile, MASKED by the server to its last four digits (`********4567`); filled
   * only when a PATIENT or MOBILE key matched it, else `""`. Absent from an older server. Shown as sent.
   */
  customerMobile?: string
}

/** BackOffice 2806: one unit picked on an approval document, and the hold it puts on its serial. */
export interface PickSupportApprovalUnit {
  lineNumber: number
  pickIndex: number
  gtin: string
  serialNumber: string
  serialWithheld?: boolean
  /** BackOffice 5023: the unit carries a serial-conflict waiver. Absent from an older server: reads false. */
  serialWaived?: boolean
  hold: string
  explanationEn: string
  explanationAr: string
}

/**
 * BackOffice 2806 (spec 2805 D1): one approval picking document (`NPHS`, `WSFT`, `WP`, `WASL`) a lookup key named. It
 * has no delivery and is never in a stuck shape. Spec 5019 (BackOffice 5026) finds it by its approval number too.
 */
export interface PickSupportApprovalDocument {
  documentNo: string
  sourceType: string
  sourceKey: string
  storeCode: string
  state: string
  voidReason: string
  consumedByTrx: string
  /** Local wall clock: its last act; null when none is recorded. */
  lastActAt: string | null
  matchedBy: PickSupportKeyKind[]
  units: PickSupportApprovalUnit[]
  explanationEn: string
  explanationAr: string
  mayBeReleased: boolean
  /** BackOffice 5026: masked by the server (`********4567`); `""` unless a PATIENT or MOBILE key matched it. */
  customerMobile?: string
}

/**
 * Spec 3242 (BackOffice 3234) — one donor host that is NOT a delivery (a Wasfaty+ order, a prescription session, an
 * approval…) a lookup key named, through a donor request, its DNR document or the host key itself. Diagnosed by its
 * key on the diagnosis door, as a delivery is. A delivery host is in `deliveries`, never here.
 */
export interface PickSupportResolvedHost {
  /** `PSES`, `WP`, `NPHS`, `WSFT`, `POS`. */
  hostSourceType: string
  /** The host's key, as its donor requests carry it in `deliveryNo` (up to 64 characters). */
  hostKey: string
  /** The host in the server's words ("Wasfaty+ order 98765"). */
  hostLabel: string
  hostLabelAr: string
  /** The store the host is picked at now. */
  currentStore: string
  matchedBy: PickSupportKeyKind[]
  /** The stuck shapes it is in now; empty when in none. */
  shapes: PickSupportShape[]
}

/** One picking document (and GTIN) holding a unit of the serial looked up. */
export interface PickSupportSerialHold {
  serialNumber: string
  gtin: string
  documentNo: string
  sourceType: string
  sourceKey: string
  /** The store holding the unit: the one that picked it. */
  storeCode: string
  documentState: string
  /** The central invoice that consumed the document; empty unless the hold is CENTRAL_INVOICED. */
  consumedByTrx: string
  /** Empty for a document that belongs to no delivery. */
  deliveryNo: string
  hold: PickSupportHold
  /** The delivery's stuck shapes whose fix ends this document; empty unless STUCK. */
  shapes: PickSupportShape[]
  explanationEn: string
  explanationAr: string
  /**
   * True when SIS.Api withheld this unit's serial (BackOffice 2872). Absent reads false. Always false
   * today (only a granted caller gets holds), but drawn by the same rule as a unit (ticket 540).
   */
  serialWithheld?: boolean
}

/**
 * What a lookup key resolved to. `matched: false` is a 200 with the server's sentence in
 * `messageEn` / `messageAr` (and both lists empty) — an answer, not an error.
 */
export interface PickSupportResolution {
  key: string
  matched: boolean
  messageEn: string | null
  messageAr: string | null
  deliveries: PickSupportResolvedDelivery[]
  /** Only when the key was a serial: one entry per picking document and GTIN holding a unit. */
  serials: PickSupportSerialHold[]
  /** Spec 3242: the non-delivery donor hosts the key names, by source type then key. Absent from an older server. */
  hosts?: PickSupportResolvedHost[]
  /** BackOffice 2806: the approval picking documents the key names, by document number. They have no delivery. */
  approvalDocuments?: PickSupportApprovalDocument[]
}

// ---------------------------------------------------------------------------
// GET PickSupport/StuckNow?store=&shape= — the census (ticket 498 draws it)
// ---------------------------------------------------------------------------

/** One delivery in one stuck shape: a delivery in two shapes is two rows. */
export interface PickSupportCensusRow {
  deliveryNo: string
  orderNo: string
  /** The store the delivery sits at now. */
  currentStore: string
  shape: PickSupportShape
  /** Local wall clock; `null` when not even the delivery's entry time is recorded. */
  since: string | null
  /**
   * BackOffice 5021 (R14): a document-keyed row (`DELIVERED_NOT_INVOICED`) names its picking document, source type and
   * key; `""` (or absent, an older server) on a delivery-keyed row. Such a row's `deliveryNo` is the delivery for an `OMS`
   * document and `""` for an approval pick; `currentStore` is the document's store; `since` is when its limit passed.
   */
  documentNo?: string
  sourceType?: string
  sourceKey?: string
}

/** The census door's query: a blank filter is never sent (blank = all). */
export type PickSupportCensusParams = {
  /** The store the delivery sits at now. */
  store?: string
  /** One of the three shape codes; anything else is refused `PICK-00003`. */
  shape?: string
}

export interface PickSupportCensus {
  /** Distinct deliveries in `rows` after the filters — the count badge, shown as sent. */
  total: number
  /** Oldest `since` first, then by delivery, then by shape. */
  rows: PickSupportCensusRow[]
}

// ---------------------------------------------------------------------------
// GET PickSupport/Delivery/{deliveryNo} — the diagnosis
// ---------------------------------------------------------------------------

/** One store move of the delivery (`DCST` / `DPOL`) or of its order (`OCST` / `OPOL`). */
export interface PickSupportStoreMove {
  at: string
  by: string
  /** Which of the two moved: the delivery's number or the order's. */
  documentNo: string
  actionType: string
  fromStore: string
  toStore: string
}

/** A picked unit on a picking document line. */
export interface PickDocumentUnitModel {
  pickIndex: number
  pickType: string
  channel: string
  /** `""` when the serial is withheld (a GS1 scan embeds it). Not drawn; if ever drawn, "—", never Restricted. */
  scannedText: string
  barcode: string
  gtin: string
  /** `""` when withheld — `serialWithheld` tells that apart from a unit that never had one. */
  serialNumber: string
  /** True when SIS.Api withheld this unit's serial (BackOffice 2872). Absent reads false. */
  serialWithheld?: boolean
  /** BackOffice 5023: the unit carries a serial-conflict waiver. Absent from an older server: reads false. */
  serialWaived?: boolean
  batchLot: string
  expiryDate: string
  overrideReason: string
  pickedBy: string
  approvedBy: string
  pickedAt: string
  device: string
}

/** A picking document line. */
export interface PickDocumentLineModel {
  lineNumber: number
  sourceLine: number
  itemNumber: string
  description: string
  quantity: number
  uom: string
  shortQuantity: number
  shortReason: string
  isPickable: boolean
  coveredQuantity: number
  owedUnits: number
  coveredUnits: number
  required: number
  picked: number
  state: string
  units: PickDocumentUnitModel[]
}

/**
 * A picking document — the same model the picking doors return (BackOffice spec 1711). oms-react
 * had none until this console, so it is declared here rather than in a shared module.
 */
export interface PickDocumentModel {
  documentNo: string
  /** `OMS` (the delivery's own) or `DNR` (a donor request's). */
  sourceType: string
  sourceKey: string
  storeCode: string
  /** `OPEN`, `COMPLETE`, `CONSUMED`, `VOIDED`, `PUTBACK`. */
  state: string
  revision: number
  /** For example `STORE_CHANGE`, `SOURCE_CANCELLED`, `TRANSFERRED_OUT`; blank unless voided. */
  voidReason: string
  createdAt: string
  createdBy: string
  lastPickAt: string
  lastPickBy: string
  confirmedAt: string
  confirmedBy: string
  consumedByStore: string
  consumedByTrx: string
  confirmMode: string
  picked: number
  required: number
  lines: PickDocumentLineModel[]
}

/** A donor request line, as the order store's read returns it (donor-store-only fields left out). */
export interface PickSupportDonorRequestLine {
  deliveryLine: number
  itemNumber: string
  description: string
  uom: string
  requestedQuantity: number
  requestedUnits: number
  picked: number
  covered: number
  coveredUnits: number
  canGiveStated: boolean
  canGiveQuantity: number
  refusedUncovered: number
}

/**
 * A donor request as the diagnosis carries it: the shared `DonorRequestModel` (which other
 * screens read and which is NOT widened here) plus its document, unit count, reference and lines.
 * The donor-store-only fields and the action flags also come over the wire; the console takes no
 * request action, so they are not modelled.
 */
export interface PickSupportDonorRequest extends Omit<DonorRequestModel, 'state'> {
  /** `OPEN`, `FULFILLED`, `TRANSFERRED`, `CANCELLED` — open here, so a later state still parses. */
  state: Open<DonorRequestModel['state']>
  documentNo: string
  documentState: string
  documentRevision: number
  documentVoidReason: string
  unitsPicked: number
  /** `DNR:{requestNo}`. */
  reference: string
  lines: PickSupportDonorRequestLine[]
}

/** A donor request a shape is about, and what its fix does to it. */
export interface PickSupportShapeRequest {
  requestNo: string
  documentNo: string
  orderStore: string
  donorStore: string
  state: string
  action: PickSupportAction
}

/** One of the delivery's own (OMS) documents a shape is about, and what its fix does to it. */
export interface PickSupportShapeDocument {
  documentNo: string
  storeCode: string
  state: string
  action: PickSupportAction
}

/** One stuck shape the delivery is in: what is wrong, its one fix, and the words to say. */
export interface PickSupportShapeMatch {
  shape: PickSupportShape
  explanationEn: string
  explanationAr: string
  fixEn: string
  fixAr: string
  tellTheStoreEn: string
  tellTheStoreAr: string
  requests: PickSupportShapeRequest[]
  documents: PickSupportShapeDocument[]
}

/** One step of the merged timeline, oldest first. */
export interface PickSupportTimelineEntry {
  at: string
  source: PickSupportTimelineSource
  /** The picking document, the donor request or the Sd document the step belongs to. */
  key: string
  /** 0 for a log line or a reconstructed step. */
  seq: number
  eventType: string
  actor: string
  approvedBy: string
  reason: string
  complaintRef: string
  detail: string
  /** Read off a pre-trail request's stamp columns: its time is the column's, not the act's. */
  reconstructed: boolean
}

/** The copy-diagnosis bundle, copied VERBATIM — never assembled on the client. */
export interface PickSupportCopyBundle {
  text: string
  json: string
}

export interface PickSupportDiagnosis {
  /** The key diagnosed: a delivery number, or (spec 3242) another donor host's key. */
  deliveryNo: string
  /**
   * Spec 3242 (BackOffice 3234): the host the key names — `OMS` for a delivery, another channel (`PSES`, `WP`…) for a
   * donor host with no delivery. Absent from an older server, which reads as a delivery.
   */
  hostSourceType?: string
  /** The host in the server's words, English and Arabic; absent from an older server. */
  hostLabel?: string
  hostLabelAr?: string
  orderNo: string
  currentStore: string
  /** The delivery's Sd status letters, raw. Empty = not set. */
  readyStatus: string
  closeStatus: string
  verdict: PickSupportVerdict
  /** The PICK-00004 / PICK-00210 sentences the invoice would be refused with, or null. English only. */
  refusalText: string | null
  storeHistory: PickSupportStoreMove[]
  /** The delivery's own (OMS) and its requests' (DNR) documents, oldest first. */
  documents: PickDocumentModel[]
  donorRequests: PickSupportDonorRequest[]
  /** Every stuck shape; empty when HEALTHY or UNKNOWN. */
  shapes: PickSupportShapeMatch[]
  timeline: PickSupportTimelineEntry[]
  copy: PickSupportCopyBundle
}

// ---------------------------------------------------------------------------
// POST PickSupport/Delivery/{deliveryNo}/Fix — the one fix (ticket 497 draws it)
// ---------------------------------------------------------------------------

/** No actor field: the server takes the signed-in user from the cookie session. */
export interface PickSupportFixRequest {
  shape: PickSupportShape
  reason: string
  complaintRef: string
}

export interface PickSupportFixResult {
  shape: PickSupportShape
  tellTheStoreEn: string
  tellTheStoreAr: string
  /** The delivery re-read after the fix. `null` when that re-read failed — the fix STILL stands. */
  diagnosis: PickSupportDiagnosis | null
}

// ---------------------------------------------------------------------------
// Spec 5019 / BackOffice 5025 — the case's history reads (Serial, Attempts, Holds)
// ---------------------------------------------------------------------------

/** Where a history row was read: HQ's sold ledger, a legacy till invoice's picks, or the NewPos mirror. */
export const PICK_SUPPORT_HISTORY_SOURCES = ['LEDGER', 'LEGACY', 'NEWPOS'] as const
export type PickSupportHistorySource = Open<(typeof PICK_SUPPORT_HISTORY_SOURCES)[number]>

/** A hold-ledger row's kind: HOLD adds, RELEASE takes away, SOLD is 0. */
export const PICK_SUPPORT_HOLD_KINDS = ['HOLD', 'RELEASE', 'SOLD'] as const

/** One picking document that held the serial. */
export interface PickSupportSerialLifeDocument {
  documentNo: string
  sourceType: string
  sourceKey: string
  storeCode: string
  state: string
  voidReason: string
  consumedByTrx: string
  lineNumber: number
  pickIndex: number
  itemNumber: string
  gtin: string
  batchLot: string
  pickedAt: string | null
}

/** One sale or return of the serial, in the HQ ledger or the NewPos mirror. */
export interface PickSupportSerialLifeSale {
  source: PickSupportHistorySource
  /** `SALE` or `RETURN`. */
  kind: Open<'SALE' | 'RETURN'>
  storeCode: string
  till: string
  transactionId: string
  receiptNumber: string
  lineNumber: number
  itemNumber: string
  gtin: string
  lot: string
  status: string
  /** Counts in its ledger's net. */
  completed: boolean
  /** The ledger row's share of a pack (1 for a NewPos pick). */
  share: number
  pickDocumentNumber: string
  at: string | null
}

/**
 * `GET PickSupport/Serial?gtin=&serial=`. Without the serial grant nothing is looked up: `serialWithheld: true`, the
 * serial blank and every list empty. `netBalance` (HQ ledger, packs) and `newPosNet` (mirror, units) are two views of
 * the same sales: never added.
 */
export interface PickSupportSerialLife {
  gtin: string
  serialNumber: string
  serialWithheld: boolean
  matched: boolean
  messageEn: string | null
  messageAr: string | null
  lots: string[]
  lotConflict: boolean
  documents: PickSupportSerialLifeDocument[]
  sales: PickSupportSerialLifeSale[]
  netBalance: number
  newPosNet: number
  /** The HQ mirror could not be read: the NewPos rows are missing, not absent. */
  newPosUnavailable: boolean
}

export interface PickSupportAttemptUnit {
  lineNumber: number
  pickIndex: number
  pickDocumentLine: number
  pickDocumentIndex: number
  gtin: string
  serialNumber: string
  serialWithheld?: boolean
  lot: string
}

/** One till transaction that carried the document. */
export interface PickSupportTillAttempt {
  source: PickSupportHistorySource
  transactionId: string
  receiptNumber: string
  storeCode: string
  registerId: string
  operatorId: string
  status: string
  state: string
  isReturn: boolean
  /** The document revision it carried; null for a legacy invoice (it records none). */
  revision: number | null
  openedAt: string | null
  completedAt: string | null
  units: PickSupportAttemptUnit[]
}

/** `GET PickSupport/Document/{documentNo}/Attempts`, oldest first. Unknown document → `PICK-00001`. */
export interface PickSupportDocumentAttempts {
  documentNo: string
  total: number
  newPosUnavailable: boolean
  attempts: PickSupportTillAttempt[]
}

export interface PickSupportHoldRow {
  at: string
  kind: Open<(typeof PICK_SUPPORT_HOLD_KINDS)[number]>
  quantity: number
  storeCode: string
  itemNumber: string
  batch: string
  takeId: string
  soldStore: string
  soldTrx: string
  reason: string
}

export interface PickSupportHoldUnit {
  lineNumber: number
  pickIndex: number
  itemNumber: string
  gtin: string
  serialNumber: string
  serialWithheld?: boolean
  batchLot: string
  /** The unit is still picked on the document. */
  onDocument: boolean
  /** The ledger's balance for it now. */
  held: number
  rows: PickSupportHoldRow[]
}

export interface PickSupportDeliveryStep {
  at: string
  actionType: string
  by: string
  storeCode: string
}

export interface PickSupportDeliveryStatus {
  deliveryNo: string
  deliveryStatus: string
  closeStatus: string
  outForDeliveryAt: string | null
  deliveredAt: string | null
  steps: PickSupportDeliveryStep[]
}

/** `GET PickSupport/Document/{documentNo}/Holds`. Unknown document → `PICK-00001`. */
export interface PickSupportHoldLedger {
  documentNo: string
  sourceType: string
  sourceKey: string
  storeCode: string
  state: string
  voidReason: string
  units: PickSupportHoldUnit[]
  deliveries: PickSupportDeliveryStatus[]
}

// ---------------------------------------------------------------------------
// Spec 5019 / BackOffice 5026 — GET PickSupport/StoreDay?store=&date=&source=&state=
// ---------------------------------------------------------------------------

/** The sources and states the store-day door accepts; anything else is refused `PICK-00003`. */
export const PICK_SUPPORT_DAY_SOURCES = ['OMS', 'NPHS', 'WSFT', 'WP', 'POS', 'DRS', 'DNR', 'PSES', 'WASL'] as const
export const PICK_SUPPORT_DAY_STATES = ['OPEN', 'COMPLETE', 'CONSUMED', 'VOIDED', 'PUTBACK'] as const

export type PickSupportStoreDayParams = {
  store: string
  /** `yyyy-MM-dd`, local. */
  date: string
  source?: string
  state?: string
}

export interface PickSupportStoreDayRow {
  documentNo: string
  sourceType: string
  sourceKey: string
  state: string
  voidReason: string
  consumedByTrx: string
  revision: number
  createdAt: string
  lastActAt: string | null
}

/** Newest `createdAt` first. */
export interface PickSupportStoreDay {
  store: string
  date: string
  source: string
  state: string
  total: number
  documents: PickSupportStoreDayRow[]
}

// ---------------------------------------------------------------------------
// Spec 5019 / BackOffice 5020, 5024 — the named repairs (ADR 0159), behind PickSupportRepair:06
// ---------------------------------------------------------------------------

/** The body every repair takes. No actor: the session is the actor. */
export interface PickSupportRepairRequest {
  reason: string
  complaintRef: string
}

/**
 * BackOffice 5024: swap serial's body. `scannedText` wins when non-blank (the GS U+001D kept after a lot or serial); else
 * all four fields (GTIN 8–14 digits, expiry `yyMMdd` or `yyyy-MM-dd`).
 */
export interface PickSupportSwapSerialRequest extends PickSupportRepairRequest {
  scannedText: string
  gtin: string
  batchLot: string
  serialNumber: string
  expiryDate: string
}

/** BackOffice 5024: a unit's box before and after. Serials read `[restricted]` without the serial grant. */
export interface PickSupportSerialSwap {
  lineNumber: number
  pickIndex: number
  gtinBefore: string
  serialBefore: string
  batchLotBefore: string
  expiryDateBefore: string
  gtin: string
  serialNumber: string
  batchLot: string
  expiryDate: string
  holdMoved: boolean
}

/** What a repair did (`POST PickSupport/Document/{no}/Unvoid`, `…/Unit/{line}/{index}/SwapSerial`). */
export interface PickSupportRepairResult {
  /** `UNVOID`, `SWAP_SERIAL`, … */
  repair: string
  documentNo: string
  stateBefore: string
  voidReasonBefore: string
  state: string
  revision: number
  /** Unvoid: the source's delivery read delivered, so no hold was taken. */
  delivered: boolean
  /** Unvoid: units that took their hold again; swap: 1 when the hold moved. */
  holdsTaken: number
  tellTheStoreEn: string
  tellTheStoreAr: string
  /** The document's case re-read after the commit; `null` when that re-read failed — the repair STILL stands. */
  document: PickSupportApprovalDocument | null
  /** Swap serial only. */
  swap: PickSupportSerialSwap | null
  /** BackOffice 5023: the waiver granted; null (or absent) for any other repair. */
  waiver?: PickSerialWaiverModel | null
  /** BackOffice 5031 move: the store the pick went to; `""` for any other repair. */
  toStore?: string
  /** BackOffice 5031 move: the live document the new store holds now; `""` for any other repair. */
  newDocumentNo?: string
}

/**
 * BackOffice 5023: the serial-conflict waiver's body (`POST PickSupport/Document/{no}/Waiver`). `scannedText` is the box
 * that left, as scanned (the GS kept), carrying the unit's own GTIN and serial.
 */
export interface PickSerialWaiverRequest extends PickSupportRepairRequest {
  lineNumber: number
  pickIndex: number
  scannedText: string
}

/** BackOffice 5023: a granted waiver. The conflicting sale as read when it was granted. `serialNumber` `""` when withheld. */
export interface PickSerialWaiverModel {
  documentNo: string
  lineNumber: number
  pickIndex: number
  gtin: string
  serialNumber: string
  serialWithheld: boolean
  batchLot: string
  conflictStore: string
  conflictMachine: string
  conflictTrx: string
  conflictLot: string
  waivedBy: string
  /** Local wall clock. */
  waivedAt: string
}

/** BackOffice 5031: the move's body (`POST PickSupport/Document/{no}/Move`). */
export interface PickSupportMoveRequest extends PickSupportRepairRequest {
  toStore: string
}

// ---------------------------------------------------------------------------
// Spec 5019 / BackOffice 5027 — the serial conflicts list, behind PickSupport:03
// ---------------------------------------------------------------------------

/** `GET PickSupport/SerialConflicts?from=&to=` — local days `yyyy-MM-dd`, inclusive; absent = open end. */
export type PickSupportSerialConflictsParams = {
  from?: string
  to?: string
}

/** One waiver beside its document and the earlier sale of the same GTIN + serial. */
export interface PickSerialConflictRow {
  documentNo: string
  sourceType: string
  sourceKey: string
  lineNumber: number
  pickIndex: number
  gtin: string
  /** `""` when withheld (`serialWithheld`). */
  serialNumber: string
  serialWithheld: boolean
  /** This box's lot, from its pasted GS1 text. */
  batchLot: string
  documentStore: string
  documentState: string
  /** The sale that consumed the document; `""` until it is consumed. */
  documentSale: string
  conflictStore: string
  conflictMachine: string
  conflictTrx: string
  conflictLot: string
  reason: string
  complaintRef: string
  waivedBy: string
  /** Local wall clock. */
  waivedAt: string
}

/** Newest first. `from` / `to` echo the window as applied (null = open end). */
export interface PickSerialConflicts {
  from: string | null
  to: string | null
  total: number
  waivers: PickSerialConflictRow[]
}

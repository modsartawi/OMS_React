/**
 * The POS transaction console's answers (ticket 1013; BackOffice spec 4695, doors 4696 + 4697), read field by field.
 * Nothing the server sends beyond the agreed fields is kept, and a field it left out reads as its empty value — never
 * `undefined` on screen, never a throw. The HQ mirror stores "no value" as `''` (its columns are `NOT NULL DEFAULT ''`),
 * so a blank string reads as null wherever null means "absent".
 *
 * Built against the spec's contract before the doors existed, then reconciled with the doors as built (BackOffice
 * 4696-4699, spec 4695 review): every reader below reads the names the door's answer classes serialise
 * (`Sartawi.Retail.Data/Modules/Pos/TransactionConsole/*Answer*.cs`), and no field the mirror never holds.
 *
 * The codes arrive as strings (the server's `const string`s, not enums): `kind`, `state`, `origin`, `returned`,
 * `matchedAs`. A code outside the lists below is kept raw and shown raw (`./words`).
 */
import { readConnected, type ConnectedDocument } from './connected'

/** `matchedAs`: the keys the server matched the box against (spec 4695 §Search). */
export const MATCHED_AS = ['transactionId', 'mobile', 'receipt', 'zatca', 'delivery', 'order'] as const
export const KINDS = ['Sale', 'Return', 'ExchangeSale', 'ExchangeReturn'] as const
/** 4649's `InsuranceInvoiceState`, generalised (spec 4695: moved to a shared place, not copied). */
export const STATES = ['Invoiced', 'OpenAtStore', 'Voided'] as const
export const ORIGINS = ['WalkIn', 'Delivery', 'CallCenter'] as const
/** `NphiesInvoiceReturnRule`, reused. */
export const RETURNED_STATES = ['Not', 'Partly', 'Fully'] as const

export interface SearchRow {
  transactionId: string
  storeId: string
  receiptNumber: string
  openedAt: string
  /** Null unless the transaction completed (or was voided). */
  completedAt: string | null
  kind: string
  state: string
  /** The loyalty mobile (`Header.LoyaltyMobile`); null for an anonymous walk-in. */
  mobile: string | null
  origin: string
  itemCount: number
  grandTotal: number
  returned: string
  insured: boolean
  /** The store's currency (`Header.Currency`), for its decimals; '' when the server leaves it out (2 decimals). */
  currency: string
}

export interface SearchPage {
  matchedAs: string[]
  /** The server stopped at its cap (500): the rows are the newest, not all. */
  truncated: boolean
  rows: SearchRow[]
}

/** One `PosTransactionCondition`. Line 0 is the header: its money is its RATE, its value structurally 0. */
export interface ConsoleCondition {
  lineNumber: number
  stepNumber: number
  conditionCounter: number
  conditionType: string
  /** The condition type's text, from master data; '' when HQ has none (the type is shown). */
  conditionName: string
  calculationType: string
  conditionRate: number
  conditionValue: number
  /** `A` automatic, `M` manual, `B` bonus buy, `H` a header condition's distributed copy (it carries the line's share of
   *  the header condition's money, and the engine adds it to the line's net). */
  conditionOrigin: string
  /** `P` is a payment condition (a tender's share), never part of the line's net; `F` a fee. */
  conditionCategory: string
  isStatistical: boolean
  /** Set when the engine switched the condition off; an inactive condition adds nothing. */
  inactiveReason: string | null
  promotionNumber: string | null
  bbyNumber: string | null
  promotionCouponCode: string | null
}

export interface ConsoleLine {
  lineNumber: number
  lineType: string
  materialNumber: string
  description: string
  /** The material's Arabic name, from master data; '' when HQ has none. */
  descriptionAr: string
  barcode: string
  unitOfMeasure: string
  quantity: number
  unitPrice: number
  grossValue: number
  salesDiscount: number
  promotionDiscount: number
  promotionCouponDiscount: number
  netValue: number
  taxValue: number
  grandTotal: number
  deductibleGroup: string | null
  insuranceItemCategory: string | null
  isGs1: boolean
  isReturn: boolean
  isVoided: boolean
  returnReasonCode: string | null
  originalTransactionId: string | null
  originalLineNumber: number | null
  promotionCouponCode: string | null
  /** Door 4698: how much of this line came back over every completed return (0 on a return's own lines). */
  returnedQuantity: number
  /** The insurance split (door 4698): patient share (deductible), payer share (receivable), uncovered, each with VAT. */
  approvedQuantity: number | null
  calculatedDeductible: number
  deductibleAmount: number
  deductibleVat: number
  receivableAmount: number
  receivableVat: number
  uncoveredAmount: number
  uncoveredVat: number
  conditions: ConsoleCondition[]
  picks: ConsolePick[]
  ruleUnits: ConsoleRuleUnit[]
}

/** One `PosTransactionPick` of a line: a serial, a batch or a GS1 scan. */
export interface ConsolePick {
  pickIndex: number
  kind: string
  gtin: string | null
  serialNumber: string | null
  /** The GS1 lot the pack carries (AI 10). */
  lot: string | null
  /** The SAP batch the unit was booked against. */
  batch: string | null
  expiry: string | null
  quantity: number
  /** The serial / RSD check's result (`SerialCheck`); null when none. */
  rsdState: string | null
}

/** One `PosTransactionRuleUnit`: a unit of the line in the promotion engine's cart, what it cost, the discount it took and
 *  what was paid for it. The mirror holds no rule id or role per unit. */
export interface ConsoleRuleUnit {
  unitIndex: number
  net: number
  discount: number
  paid: number
}

export interface ConsoleTender {
  tenderNumber: number
  tenderType: string
  amount: number
  changeAmount: number
  isRefund: boolean
  isOverride: boolean
  isParked: boolean
  cardBrand: string | null
  cardType: string | null
  /** The mirror's value, already masked by the till. The console never unmasks. */
  cardNumber: string | null
  entryMode: string | null
  authorizationCode: string | null
  retrievalReferenceNumber: string | null
  referenceNumber: string | null
  responseCode: string | null
  terminalId: string | null
  merchantId: string | null
  acquirerBank: string | null
  walletProvider: string | null
  providerTransactionId: string | null
  authorizedAt: string | null
  recordedAt: string
  settlementState: string
  originalTenderReference: string | null
  overrideActorId: string | null
  overrideReason: string | null
  overrideStatus: string | null
}

export interface ConsoleHeader {
  transactionId: string
  receiptNumber: string
  storeId: string
  /** From master data; '' when HQ has none (the code is shown). */
  storeName: string
  registerId: string
  operatorId: string
  operatorName: string
  shiftId: string
  /** The header's raw `Status`. */
  status: string
  state: string
  kind: string
  origin: string
  currency: string
  openedAt: string
  completedAt: string | null
  isReturn: boolean
  isTraining: boolean
  originalTransactionId: string | null
  exchangeGroupId: string | null
  exchangePairTransactionId: string | null
  grossValue: number
  salesDiscount: number
  promotionDiscount: number
  promotionCouponDiscount: number
  netValue: number
  taxValue: number
  grandTotal: number
  totalTendered: number
  totalChange: number
  isDeductibleApplicable: boolean
  /** The insured split of the whole invoice (door 4698). */
  deductibleAmount: number
  deductibleVat: number
  receivableAmount: number
  receivableVat: number
  uncoveredAmount: number
  uncoveredVat: number
  maxPayerShareTotal: number
  loyaltyMobile: string | null
  loyaltyId: string | null
  loyaltyTier: string | null
  loyaltyGroups: string | null
  loyaltyUnverified: boolean
  /** ZATCA, from `PosReceipt`: null before a receipt was issued. */
  invoiceNumber: string | null
  sequentialNumber: number | null
  zatcaQrBase64: string | null
  /** Flags. */
  ruleOfflineMode: boolean
  promotionsSuppressed: boolean
  reprinted: boolean
  reprintCount: number
}

/** Another transaction, named by a section of this one (its original, a return against it, the exchange's other leg). */
export interface TrxRef {
  transactionId: string
  receiptNumber: string
  storeId: string
  completedAt: string | null
  grandTotal: number
  kind: string
  state: string
}

/** One `PosReturnLineLink`: a return line and the original line it gave back. `description` is the original line's. */
export interface ReturnLineLink {
  returnLineNumber: number
  originalLineNumber: number
  quantity: number
  amount: number
  description: string
}

/** One `PosReturnTenderLink`, with the return tender's type and settlement state. */
export interface ReturnTenderLink {
  returnTenderNumber: number
  originalTenderNumber: number
  amount: number
  tenderType: string
  settlementState: string
}

/** One `PosReturnConditionLink`: a sale condition (a bonus buy's unit) a return refunded. */
export interface ReturnConditionLink {
  originalLineNumber: number
  stepNumber: number
  conditionCounter: number
  conditionKey: string
  returnTransactionId: string
  returnLineNumber: number
  refundedAt: string
}

/** A return (or an exchange's return leg) against this sale, with what it gave back. Every non-training return is listed;
 *  only a COMPLETED one `counts` toward what came back (a voided or open one is listed, marked). */
export interface ReturnDoc extends TrxRef {
  registerId: string
  operatorId: string
  operatorName: string
  counts: boolean
  lines: ReturnLineLink[]
  tenders: ReturnTenderLink[]
  conditions: ReturnConditionLink[]
}

/** One sale line: what was sold, what came back over every completed return, and what is left to refund. */
export interface LeftToRefund {
  lineNumber: number
  description: string
  sold: number
  returned: number
  left: number
  amountReturned: number
  /** The sale line's total less what came back. */
  amountLeft: number
}

/** One OPEN `PosRefundReservation` against the sale (the door serves only the unreleased ones, as `HELD`): money a return
 *  in progress is holding against the original. */
export interface RefundReservation {
  reservationId: string
  originalTransactionId: string
  amount: number
  reservedBy: string
  reservedAt: string
  state: string
}

/** `returns` (door 4698): on a sale, `returns` + `leftToRefund` + the reservations; on a return, its `original`, its own
 *  links, and what is left on the original. */
export interface ConsoleReturns {
  original: TrxRef | null
  returns: ReturnDoc[]
  lineLinks: ReturnLineLink[]
  tenderLinks: ReturnTenderLink[]
  conditionLinks: ReturnConditionLink[]
  leftToRefund: LeftToRefund[]
  reservations: RefundReservation[]
}

/** `exchange` (door 4698): the other leg, by `ExchangePairTransactionId` / `ExchangeGroupId`; null when not an exchange. */
export interface ConsoleExchange {
  /** '' when the legs are tied only by `ExchangePairTransactionId`. */
  groupId: string
  pair: TrxRef | null
  /** `pair` (by `ExchangePairTransactionId`) or `group` (by `ExchangeGroupId`); '' when the other leg is not on the mirror. */
  matchedBy: string
}

/** One `PosAuditEvent` (door 4698), in `SequenceNumber` order. Names come from HQ master data; '' when HQ has none. */
export interface AuditEvent {
  eventId: string
  sequenceNumber: number
  /** Local wall clock, as the till stamped it. */
  timestamp: string
  action: string
  success: boolean
  operatorId: string
  operatorName: string
  registerId: string
  lineNumber: number | null
  reasonCode: string | null
  supervisorId: string | null
  supervisorName: string
  beforeValue: string | null
  afterValue: string | null
  details: string | null
  otpMobile: string | null
}

/** One reprint, rebuilt by the door from the reprint events (`PosReceipt` keeps only the last). */
export interface Reprint {
  copyNumber: number
  at: string
  /** The `RECEIPT_REPRINT` audit event's id; '' when absent. */
  eventId: string
  /** The register the copy was printed on; '' when absent. */
  registerId: string
  operatorId: string
  operatorName: string
  reasonCode: string | null
  details: string | null
}

/** One `PosTransactionCoupon`. */
export interface ConsoleCoupon {
  couponNumber: number
  couponCode: string
  /** The coupon's own material (a coupon article), '' when none. */
  materialNumber: string
  lineNumber: number | null
  discount: number
  redeemState: string
}

/** `PosTransactionInsurance` (1:1): the claim. The mirror holds the payer's code only (no name), and no prescriber or
 *  facility. */
export interface ConsoleInsurance {
  payerCode: string
  actionType: string
  insuranceType: string
  /** The approval number. */
  referenceNumber: string
  authorizationId: string
  patientId: string
  patientName: string
  memberCardNumber: string
  policyNumber: string
  policyName: string
  policyClass: string
  diagnosis: string
  eligibilityReference: string
  approvedAt: string | null
}

/** One `PosTransactionDeductibleGroup`: the patient share the rule calculated, and what was applied after the cap. */
export interface DeductibleGroup {
  groupCode: string
  rate: number
  maxAmount: number
  calculated: number
  applied: number
  vat: number
}

/** `PosReceipt`, for the receipt preview. Null before a receipt was issued. */
export interface ConsoleReceipt {
  invoiceNumber: string
  sequentialNumber: number | null
  zatcaQrBase64: string
  storeName: string
  storeNameAr: string
  vatNumber: string
  operatorName: string
  printedAt: string
}

/** `matchedBy` (door 4698): the rule that tied an integration row to this transaction. `submissionReference`: the OMS
 *  call-center callbacks, keyed by the header's `SubmissionReference`; `entityEvents`: a sync batch of its audit events
 *  (`EntityId` = `TransactionId:from-to`). */
export const MATCH_RULES = ['transactionId', 'receipt', 'submissionReference', 'entityId', 'entityEvents'] as const

/** One `PosIntegrationAttempt` (`IntegrationType`, `Status`, `FailureReason`). */
export interface IntegrationAttempt {
  attemptId: string
  transactionReference: string
  integration: string
  storeCode: string
  operatorId: string
  startedAt: string
  finishedAt: string | null
  outcome: string
  message: string | null
  /** When the store shipped the attempt row to HQ. */
  shippedAt: string | null
  matchedBy: string
}

/** One `PosRecallRegistry` row: a till that recalled the transaction (to return or reprint it). */
export interface Recall {
  recallId: string
  recalledAt: string
  requestingStore: string
  channel: string
  requestingUser: string
  operatorId: string
  operatorName: string
  matchedBy: string
}

/** One `PosSyncInbox` row: when a part of this transaction left the store and reached HQ. */
export interface SyncArrival {
  inboxId: string
  entityType: string
  entityId: string
  action: string
  stampedAt: string
  receivedAt: string
  appliedAt: string | null
  /** `APPLIED`, `ERROR` or `PENDING`. */
  status: string
  attemptsCount: number
  errorMessage: string | null
  matchedBy: string
}

export interface ConsoleIntegrations {
  attempts: IntegrationAttempt[]
  recalls: Recall[]
  syncInbox: SyncArrival[]
}

/** `GET …/Raw` (`:06`): every mirror row behind the transaction, table by table, as stored. */
export interface RawAnswer {
  tables: { table: string; rows: unknown[] }[]
}

export interface ConsoleAnswer {
  header: ConsoleHeader
  lines: ConsoleLine[]
  /** Every condition, line 0 (the header) included. */
  conditions: ConsoleCondition[]
  tenders: ConsoleTender[]
  returns: ConsoleReturns
  exchange: ConsoleExchange | null
  audit: AuditEvent[]
  reprints: Reprint[]
  coupons: ConsoleCoupon[]
  insurance: ConsoleInsurance | null
  deductibleGroups: DeductibleGroup[]
  receipt: ConsoleReceipt | null
  integrations: ConsoleIntegrations
  /** The connected documents (1015, door 4699); null while the door serves none. */
  connected: ConnectedDocument[] | null
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const strOrNull = (v: unknown): string | null => {
  const s = str(v)
  return s.trim() === '' ? null : s
}
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const bool = (v: unknown): boolean => v === true
const list = <T>(v: unknown, read: (x: unknown) => T): T[] => (Array.isArray(v) ? v.map(read) : [])

function readRow(v: unknown): SearchRow {
  const o = obj(v)
  return {
    transactionId: str(o.transactionId),
    storeId: str(o.storeId),
    receiptNumber: str(o.receiptNumber),
    openedAt: str(o.openedAt),
    completedAt: strOrNull(o.completedAt),
    kind: str(o.kind),
    state: str(o.state),
    mobile: strOrNull(o.mobile),
    origin: str(o.origin),
    itemCount: num(o.itemCount),
    grandTotal: num(o.grandTotal),
    returned: str(o.returned),
    insured: bool(o.insured),
    currency: str(o.currency),
  }
}

export function readSearchPage(v: unknown): SearchPage {
  const o = obj(v)
  return { matchedAs: list(o.matchedAs, str).filter(Boolean), truncated: bool(o.truncated), rows: list(o.rows, readRow) }
}

function readCondition(v: unknown): ConsoleCondition {
  const o = obj(v)
  return {
    lineNumber: num(o.lineNumber),
    stepNumber: num(o.stepNumber),
    conditionCounter: num(o.conditionCounter),
    conditionType: str(o.conditionType),
    conditionName: str(o.conditionName),
    calculationType: str(o.calculationType),
    conditionRate: num(o.conditionRate),
    conditionValue: num(o.conditionValue),
    conditionOrigin: str(o.conditionOrigin),
    conditionCategory: str(o.conditionCategory),
    isStatistical: bool(o.isStatistical),
    inactiveReason: strOrNull(o.inactiveReason),
    promotionNumber: strOrNull(o.promotionNumber),
    bbyNumber: strOrNull(o.bbyNumber),
    promotionCouponCode: strOrNull(o.promotionCouponCode),
  }
}

function readLine(v: unknown): ConsoleLine {
  const o = obj(v)
  return {
    lineNumber: num(o.lineNumber),
    lineType: str(o.lineType),
    materialNumber: str(o.materialNumber),
    description: str(o.description),
    descriptionAr: str(o.descriptionAr),
    barcode: str(o.barcode),
    unitOfMeasure: str(o.unitOfMeasure),
    quantity: num(o.quantity),
    unitPrice: num(o.unitPrice),
    grossValue: num(o.grossValue),
    salesDiscount: num(o.salesDiscount),
    promotionDiscount: num(o.promotionDiscount),
    promotionCouponDiscount: num(o.promotionCouponDiscount),
    netValue: num(o.netValue),
    taxValue: num(o.taxValue),
    grandTotal: num(o.grandTotal),
    deductibleGroup: strOrNull(o.deductibleGroup),
    insuranceItemCategory: strOrNull(o.insuranceItemCategory),
    isGs1: bool(o.isGs1),
    isReturn: bool(o.isReturn),
    isVoided: bool(o.isVoided),
    returnReasonCode: strOrNull(o.returnReasonCode),
    originalTransactionId: strOrNull(o.originalTransactionId),
    originalLineNumber: numOrNull(o.originalLineNumber),
    promotionCouponCode: strOrNull(o.promotionCouponCode),
    returnedQuantity: num(o.returnedQuantity),
    approvedQuantity: numOrNull(o.approvedQuantity),
    calculatedDeductible: num(o.calculatedDeductible),
    deductibleAmount: num(o.deductibleAmount),
    deductibleVat: num(o.deductibleVat),
    receivableAmount: num(o.receivableAmount),
    receivableVat: num(o.receivableVat),
    uncoveredAmount: num(o.uncoveredAmount),
    uncoveredVat: num(o.uncoveredVat),
    conditions: list(o.conditions, readCondition),
    picks: list(o.picks, readPick),
    ruleUnits: list(o.ruleUnits, readRuleUnit),
  }
}

function readPick(v: unknown): ConsolePick {
  const o = obj(v)
  return {
    pickIndex: num(o.pickIndex),
    kind: str(o.kind),
    gtin: strOrNull(o.gtin),
    serialNumber: strOrNull(o.serialNumber),
    lot: strOrNull(o.lot),
    batch: strOrNull(o.batch),
    expiry: strOrNull(o.expiry),
    quantity: num(o.quantity),
    rsdState: strOrNull(o.rsdState),
  }
}

function readRuleUnit(v: unknown): ConsoleRuleUnit {
  const o = obj(v)
  return { unitIndex: num(o.unitIndex), net: num(o.net), discount: num(o.discount), paid: num(o.paid) }
}

function readTender(v: unknown): ConsoleTender {
  const o = obj(v)
  return {
    tenderNumber: num(o.tenderNumber),
    tenderType: str(o.tenderType),
    amount: num(o.amount),
    changeAmount: num(o.changeAmount),
    isRefund: bool(o.isRefund),
    isOverride: bool(o.isOverride),
    isParked: bool(o.isParked),
    cardBrand: strOrNull(o.cardBrand),
    cardType: strOrNull(o.cardType),
    cardNumber: strOrNull(o.cardNumber),
    entryMode: strOrNull(o.entryMode),
    authorizationCode: strOrNull(o.authorizationCode),
    retrievalReferenceNumber: strOrNull(o.retrievalReferenceNumber),
    referenceNumber: strOrNull(o.referenceNumber),
    responseCode: strOrNull(o.responseCode),
    terminalId: strOrNull(o.terminalId),
    merchantId: strOrNull(o.merchantId),
    acquirerBank: strOrNull(o.acquirerBank),
    walletProvider: strOrNull(o.walletProvider),
    providerTransactionId: strOrNull(o.providerTransactionId),
    authorizedAt: strOrNull(o.authorizedAt),
    recordedAt: str(o.recordedAt),
    settlementState: str(o.settlementState),
    originalTenderReference: strOrNull(o.originalTenderReference),
    overrideActorId: strOrNull(o.overrideActorId),
    overrideReason: strOrNull(o.overrideReason),
    overrideStatus: strOrNull(o.overrideStatus),
  }
}

function readHeader(v: unknown): ConsoleHeader {
  const o = obj(v)
  return {
    transactionId: str(o.transactionId),
    receiptNumber: str(o.receiptNumber),
    storeId: str(o.storeId),
    storeName: str(o.storeName),
    registerId: str(o.registerId),
    operatorId: str(o.operatorId),
    operatorName: str(o.operatorName),
    shiftId: str(o.shiftId),
    status: str(o.status),
    state: str(o.state),
    kind: str(o.kind),
    origin: str(o.origin),
    currency: str(o.currency),
    openedAt: str(o.openedAt),
    completedAt: strOrNull(o.completedAt),
    isReturn: bool(o.isReturn),
    isTraining: bool(o.isTraining),
    originalTransactionId: strOrNull(o.originalTransactionId),
    exchangeGroupId: strOrNull(o.exchangeGroupId),
    exchangePairTransactionId: strOrNull(o.exchangePairTransactionId),
    grossValue: num(o.grossValue),
    salesDiscount: num(o.salesDiscount),
    promotionDiscount: num(o.promotionDiscount),
    promotionCouponDiscount: num(o.promotionCouponDiscount),
    netValue: num(o.netValue),
    taxValue: num(o.taxValue),
    grandTotal: num(o.grandTotal),
    totalTendered: num(o.totalTendered),
    totalChange: num(o.totalChange),
    isDeductibleApplicable: bool(o.isDeductibleApplicable),
    deductibleAmount: num(o.deductibleAmount),
    deductibleVat: num(o.deductibleVat),
    receivableAmount: num(o.receivableAmount),
    receivableVat: num(o.receivableVat),
    uncoveredAmount: num(o.uncoveredAmount),
    uncoveredVat: num(o.uncoveredVat),
    maxPayerShareTotal: num(o.maxPayerShareTotal),
    loyaltyMobile: strOrNull(o.loyaltyMobile),
    loyaltyId: strOrNull(o.loyaltyId),
    loyaltyTier: strOrNull(o.loyaltyTier),
    loyaltyGroups: strOrNull(o.loyaltyGroups),
    loyaltyUnverified: bool(o.loyaltyUnverified),
    invoiceNumber: strOrNull(o.invoiceNumber),
    sequentialNumber: numOrNull(o.sequentialNumber),
    zatcaQrBase64: strOrNull(o.zatcaQrBase64),
    ruleOfflineMode: bool(o.ruleOfflineMode),
    promotionsSuppressed: bool(o.promotionsSuppressed),
    reprinted: bool(o.reprinted),
    reprintCount: num(o.reprintCount),
  }
}

function readTrxRef(v: unknown): TrxRef {
  const o = obj(v)
  return {
    transactionId: str(o.transactionId),
    receiptNumber: str(o.receiptNumber),
    storeId: str(o.storeId),
    completedAt: strOrNull(o.completedAt),
    grandTotal: num(o.grandTotal),
    kind: str(o.kind),
    state: str(o.state),
  }
}
const trxRefOrNull = (v: unknown): TrxRef | null => (str(obj(v).transactionId) === '' ? null : readTrxRef(v))

function readReturnLineLink(v: unknown): ReturnLineLink {
  const o = obj(v)
  return {
    returnLineNumber: num(o.returnLineNumber),
    originalLineNumber: num(o.originalLineNumber),
    quantity: num(o.quantity),
    amount: num(o.amount),
    description: str(o.description),
  }
}

function readReturnTenderLink(v: unknown): ReturnTenderLink {
  const o = obj(v)
  return {
    returnTenderNumber: num(o.returnTenderNumber),
    originalTenderNumber: num(o.originalTenderNumber),
    amount: num(o.amount),
    tenderType: str(o.tenderType),
    settlementState: str(o.settlementState),
  }
}

function readReturnConditionLink(v: unknown): ReturnConditionLink {
  const o = obj(v)
  return {
    originalLineNumber: num(o.originalLineNumber),
    stepNumber: num(o.stepNumber),
    conditionCounter: num(o.conditionCounter),
    conditionKey: str(o.conditionKey),
    returnTransactionId: str(o.returnTransactionId),
    returnLineNumber: num(o.returnLineNumber),
    refundedAt: str(o.refundedAt),
  }
}

function readReturnDoc(v: unknown): ReturnDoc {
  const o = obj(v)
  return {
    ...readTrxRef(v),
    registerId: str(o.registerId),
    operatorId: str(o.operatorId),
    operatorName: str(o.operatorName),
    // A door that leaves it out lists only what counts.
    counts: o.counts === undefined ? true : bool(o.counts),
    lines: list(o.lines, readReturnLineLink),
    tenders: list(o.tenders, readReturnTenderLink),
    conditions: list(o.conditions, readReturnConditionLink),
  }
}

function readLeft(v: unknown): LeftToRefund {
  const o = obj(v)
  return {
    lineNumber: num(o.lineNumber),
    description: str(o.description),
    sold: num(o.sold),
    returned: num(o.returned),
    left: num(o.left),
    amountReturned: num(o.amountReturned),
    amountLeft: num(o.amountLeft),
  }
}

function readReservation(v: unknown): RefundReservation {
  const o = obj(v)
  return {
    reservationId: str(o.reservationId),
    originalTransactionId: str(o.originalTransactionId),
    amount: num(o.amount),
    reservedBy: str(o.reservedBy),
    reservedAt: str(o.reservedAt),
    state: str(o.state),
  }
}

function readReturns(v: unknown): ConsoleReturns {
  const o = obj(v)
  return {
    original: trxRefOrNull(o.original),
    returns: list(o.returns, readReturnDoc),
    lineLinks: list(o.lineLinks, readReturnLineLink),
    tenderLinks: list(o.tenderLinks, readReturnTenderLink),
    conditionLinks: list(o.conditionLinks, readReturnConditionLink),
    leftToRefund: list(o.leftToRefund, readLeft),
    reservations: list(o.reservations, readReservation),
  }
}

/** Null only when the door sent no exchange (not an exchange leg). A leg tied by `ExchangePairTransactionId` alone comes
 *  with `groupId: ''` and its pair, and is still an exchange. */
function readExchange(v: unknown): ConsoleExchange | null {
  const o = obj(v)
  const groupId = str(o.groupId).trim()
  const pair = trxRefOrNull(o.pair)
  return groupId === '' && pair === null ? null : { groupId, pair, matchedBy: str(o.matchedBy) }
}

function readAuditEvent(v: unknown): AuditEvent {
  const o = obj(v)
  return {
    eventId: str(o.eventId),
    sequenceNumber: num(o.sequenceNumber),
    timestamp: str(o.timestamp),
    action: str(o.action),
    success: bool(o.success),
    operatorId: str(o.operatorId),
    operatorName: str(o.operatorName),
    registerId: str(o.registerId),
    lineNumber: numOrNull(o.lineNumber),
    reasonCode: strOrNull(o.reasonCode),
    supervisorId: strOrNull(o.supervisorId),
    supervisorName: str(o.supervisorName),
    beforeValue: strOrNull(o.beforeValue),
    afterValue: strOrNull(o.afterValue),
    details: strOrNull(o.details),
    otpMobile: strOrNull(o.otpMobile),
  }
}

function readReprint(v: unknown): Reprint {
  const o = obj(v)
  return {
    copyNumber: num(o.copyNumber),
    at: str(o.at),
    eventId: str(o.eventId),
    registerId: str(o.registerId),
    operatorId: str(o.operatorId),
    operatorName: str(o.operatorName),
    reasonCode: strOrNull(o.reasonCode),
    details: strOrNull(o.details),
  }
}

function readCoupon(v: unknown): ConsoleCoupon {
  const o = obj(v)
  return {
    couponNumber: num(o.couponNumber),
    couponCode: str(o.couponCode),
    materialNumber: str(o.materialNumber),
    lineNumber: numOrNull(o.lineNumber),
    discount: num(o.discount),
    redeemState: str(o.redeemState),
  }
}

function readInsurance(v: unknown): ConsoleInsurance | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = obj(v)
  return {
    payerCode: str(o.payerCode),
    actionType: str(o.actionType),
    insuranceType: str(o.insuranceType),
    referenceNumber: str(o.referenceNumber),
    authorizationId: str(o.authorizationId),
    patientId: str(o.patientId),
    patientName: str(o.patientName),
    memberCardNumber: str(o.memberCardNumber),
    policyNumber: str(o.policyNumber),
    policyName: str(o.policyName),
    policyClass: str(o.policyClass),
    diagnosis: str(o.diagnosis),
    eligibilityReference: str(o.eligibilityReference),
    approvedAt: strOrNull(o.approvedAt),
  }
}

function readDeductibleGroup(v: unknown): DeductibleGroup {
  const o = obj(v)
  return {
    groupCode: str(o.groupCode),
    rate: num(o.rate),
    maxAmount: num(o.maxAmount),
    calculated: num(o.calculated),
    applied: num(o.applied),
    vat: num(o.vat),
  }
}

function readReceipt(v: unknown): ConsoleReceipt | null {
  const o = obj(v)
  if (str(o.invoiceNumber) === '') return null
  return {
    invoiceNumber: str(o.invoiceNumber),
    sequentialNumber: numOrNull(o.sequentialNumber),
    zatcaQrBase64: str(o.zatcaQrBase64),
    storeName: str(o.storeName),
    storeNameAr: str(o.storeNameAr),
    vatNumber: str(o.vatNumber),
    operatorName: str(o.operatorName),
    printedAt: str(o.printedAt),
  }
}

function readAttempt(v: unknown): IntegrationAttempt {
  const o = obj(v)
  return {
    attemptId: str(o.attemptId),
    transactionReference: str(o.transactionReference),
    integration: str(o.integration),
    storeCode: str(o.storeCode),
    operatorId: str(o.operatorId),
    startedAt: str(o.startedAt),
    finishedAt: strOrNull(o.finishedAt),
    outcome: str(o.outcome),
    message: strOrNull(o.message),
    shippedAt: strOrNull(o.shippedAt),
    matchedBy: str(o.matchedBy),
  }
}

function readRecall(v: unknown): Recall {
  const o = obj(v)
  return {
    recallId: str(o.recallId),
    recalledAt: str(o.recalledAt),
    requestingStore: str(o.requestingStore),
    channel: str(o.channel),
    requestingUser: str(o.requestingUser),
    operatorId: str(o.operatorId),
    operatorName: str(o.operatorName),
    matchedBy: str(o.matchedBy),
  }
}

function readArrival(v: unknown): SyncArrival {
  const o = obj(v)
  return {
    inboxId: str(o.inboxId),
    entityType: str(o.entityType),
    entityId: str(o.entityId),
    action: str(o.action),
    stampedAt: str(o.stampedAt),
    receivedAt: str(o.receivedAt),
    appliedAt: strOrNull(o.appliedAt),
    status: str(o.status),
    attemptsCount: num(o.attemptsCount),
    errorMessage: strOrNull(o.errorMessage),
    matchedBy: str(o.matchedBy),
  }
}

function readIntegrations(v: unknown): ConsoleIntegrations {
  const o = obj(v)
  return { attempts: list(o.attempts, readAttempt), recalls: list(o.recalls, readRecall), syncInbox: list(o.syncInbox, readArrival) }
}

/** The Raw door's answer. The rows are kept as the server sent them: this is the one place the console shows data unread. */
export function readRaw(v: unknown): RawAnswer {
  const o = obj(v)
  return {
    tables: list(o.tables, (x) => {
      const t = obj(x)
      return { table: str(t.table), rows: Array.isArray(t.rows) ? (t.rows as unknown[]) : [] }
    }),
  }
}

export function readConsole(v: unknown): ConsoleAnswer {
  const o = obj(v)
  return {
    header: readHeader(o.header),
    lines: list(o.lines, readLine),
    conditions: list(o.conditions, readCondition),
    tenders: list(o.tenders, readTender),
    returns: readReturns(o.returns),
    exchange: readExchange(o.exchange),
    audit: list(o.audit, readAuditEvent),
    reprints: list(o.reprints, readReprint),
    coupons: list(o.coupons, readCoupon),
    insurance: readInsurance(o.insurance),
    deductibleGroups: list(o.deductibleGroups, readDeductibleGroup),
    receipt: readReceipt(o.receipt),
    integrations: readIntegrations(o.integrations),
    connected: readConnected(o.connected),
  }
}

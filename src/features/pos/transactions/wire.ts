/**
 * The POS transaction console's answers (ticket 1013; BackOffice spec 4695, doors 4696 + 4697), read field by field.
 * Nothing the server sends beyond the agreed fields is kept, and a field it left out reads as its empty value — never
 * `undefined` on screen, never a throw. The HQ mirror stores "no value" as `''` (its columns are `NOT NULL DEFAULT ''`),
 * so a blank string reads as null wherever null means "absent".
 *
 * Built against the spec's contract before the doors existed: where the spec names a field, that name is read; where it
 * does not, the approved prototype's fixture name is (`__fixtures__/model.ts`, the mirror's columns camelCased). The
 * ticket lists each such choice for the BackOffice side to reconcile.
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
  /** `A` automatic, `M` manual, `H` a header condition's distributed copy. */
  conditionOrigin: string
  isStatistical: boolean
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
  conditions: ConsoleCondition[]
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
  suspendedAt: string | null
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

export interface ConsoleAnswer {
  header: ConsoleHeader
  lines: ConsoleLine[]
  /** Every condition, line 0 (the header) included. */
  conditions: ConsoleCondition[]
  tenders: ConsoleTender[]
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
    isStatistical: bool(o.isStatistical),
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
    conditions: list(o.conditions, readCondition),
  }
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
    suspendedAt: strOrNull(o.suspendedAt),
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

export function readConsole(v: unknown): ConsoleAnswer {
  const o = obj(v)
  return { header: readHeader(o.header), lines: list(o.lines, readLine), conditions: list(o.conditions, readCondition), tenders: list(o.tenders, readTender), connected: readConnected(o.connected) }
}

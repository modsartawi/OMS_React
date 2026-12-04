/* Ticket 1013 vitest fixtures, moved from the approved prototype (oms-react prototype/pos-transaction-console a2aca640). POS transaction console (HQ), fixtures shape.
 *
 * Every type below mirrors one HQ mirror table (BackOffice
 * `Sartawi.Retail.Data/Modules/Pos/Sql/Create-HqMirror-PosTables.sql`), camelCased the way a
 * SIS.Api door would serialise it. Fields the mirror does NOT carry are grouped under
 * `Outside` and each says where it would come from — those are the gaps the real build owns.
 */

export type TrxStatus = 'COMPLETED' | 'OPEN' | 'SUSPENDED' | 'VOIDED'
export type Origin = 'STORE' | 'HYBRIS' | 'CALLCENTER'

/** PosTransactionHeader (PK TransactionId, a ULID). Money is DECIMAL(18,3) in the table. */
export interface PosHeader {
  transactionId: string
  status: TrxStatus
  storeId: string
  registerId: string
  operatorId: string
  customerId: string | null
  shiftId: string
  currency: string
  documentTypeId: string
  receiptProfileId: string
  salesOrganization: string
  distributionChannel: string
  procedure: string
  isReturn: boolean
  isTraining: boolean
  isPromotionApplicable: boolean
  isDeductibleApplicable: boolean
  originalTransactionId: string | null
  exchangeGroupId: string | null
  exchangePairTransactionId: string | null
  openedAt: string
  completedAt: string | null
  pricingDate: string
  grandTotal: number
  netValue: number
  grossValue: number
  taxValue: number
  totalTendered: number
  totalApplied: number
  totalChange: number
  salesDiscount: number
  promotionDiscount: number
  promotionCouponDiscount: number
  deductibleAmount: number
  deductibleVat: number
  maxPayerShareTotal: number
  otherAmount: number
  otherVat: number
  receivableAmount: number
  receivableVat: number
  uncoveredAmount: number
  uncoveredVat: number
  loyaltyId: string | null
  loyaltyTier: string | null
  loyaltyMobile: string | null
  loyaltyGroups: string | null
  loyaltyUnverified: boolean
  claimedByRegister: string | null
  claimedByOperator: string | null
  claimedAt: string | null
  claimExpiresAt: string | null
  transactionControl: string
  receiptNumber: string
  departureCountry: string | null
  pickDocumentNumber: string | null
  pickDocumentRevision: number | null
  pickEnforcement: string | null
  submissionReference: string | null
  recalledAt: string | null
  suspendedAt: string | null
  origin: Origin
  promotionEngine: string
  ruleCartVersion: number
  rulePaidCartVersion: number
  ruleSessionClosed: boolean
  ruleOfflineMode: boolean
  promotionsSuppressed: boolean
}

/** PosTransactionLine (TransactionId, LineNumber). */
export interface PosLine {
  transactionId: string
  lineNumber: number
  lineType: 'ITEM' | 'SERVICE'
  materialNumber: string
  materialGroup: string
  materialType: string
  description: string
  /** Not a mirror column: the till prints the Arabic name from the material master. Shown for realism. */
  descriptionAr: string
  barcode: string
  baseUnit: string
  unitOfMeasure: string
  numerator: number
  denominator: number
  quantity: number
  unitPrice: number
  grossValue: number
  salesDiscount: number
  promotionDiscount: number
  promotionCouponDiscount: number
  promotionCouponCode: string | null
  netValue: number
  taxValue: number
  grandTotal: number
  deductibleAmount: number
  deductibleVat: number
  calculatedDeductible: number
  maxPayerShare: number
  receivableAmount: number
  receivableVat: number
  uncoveredAmount: number
  uncoveredVat: number
  otherAmount: number
  otherVat: number
  approvedQuantity: number | null
  deductibleGroup: string | null
  insuranceItemCategory: string | null
  isGs1: boolean
  isPickableArticle: boolean
  daysSupply: number | null
  diagnosis: string | null
  pharmacistSelectionReason: string | null
  isReturn: boolean
  isVoided: boolean
  originalLineNumber: number | null
  originalTransactionId: string | null
  returnReasonCode: string | null
  lineControl: string
  lineControlStatus: string
  originalMaterialNumber: string | null
  maxQuantity: number | null
  atpAtScan: number | null
  isHostInsuranceMoney: boolean
  category: string
  isFreeGoods: boolean
}

/** PosTransactionCondition (TransactionId, LineNumber, StepNumber, ConditionCounter). Line 0 = header. */
export interface PosCondition {
  lineNumber: number
  stepNumber: number
  conditionCounter: number
  conditionType: string
  /** Not a mirror column — the engine's condition-type text, joined for display. */
  conditionName: string
  calculationType: 'C' | 'A' | 'B'
  conditionRate: number
  conditionValue: number
  conditionOrigin: 'A' | 'M' | 'H'
  isStatistical: boolean
  promotionNumber: string | null
  bbyNumber: string | null
  isPromotionCoupon: boolean
  promotionCouponCode: string | null
}

/** PosTransactionTender (TransactionId, TenderNumber). */
export interface PosTender {
  tenderNumber: number
  tenderType: string
  amount: number
  changeAmount: number
  balanceDue: number
  isOverride: boolean
  isRefund: boolean
  cardBrand: string | null
  cardNumber: string | null
  cardType: string | null
  entryMode: string | null
  authorizationCode: string | null
  referenceNumber: string | null
  retrievalReferenceNumber: string | null
  responseCode: string | null
  terminalId: string | null
  merchantId: string | null
  acquirerBank: string | null
  providerTransactionId: string | null
  walletProvider: string | null
  authorizedAt: string | null
  authExpiresAt: string | null
  originalTenderReference: string | null
  offlinePaymentAttemptId: string | null
  settlementState: string
  overrideActorId: string | null
  overrideReason: string | null
  overrideStatus: string | null
  tenderControl: string
  isParked: boolean
  settlesTenderNumber: number | null
  recordedAt: string
  parkedAmount: number
  routedAmount: number
}

/** PosTransactionCoupon (TransactionId, CouponNumber). */
export interface PosCoupon {
  couponNumber: number
  couponCode: string
  campaignId: string
  lineNumber: number | null
  discount: number
  redeemState: string
}

/** PosTransactionInsurance (1:1). */
export interface PosInsurance {
  payerCode: string
  payerName: string
  actionType: string
  insuranceType: string
  referenceNumber: string
  authorizationId: string
  patientId: string
  patientName: string
  memberCardNumber: string
  policyNumber: string
  policyClass: string
  prescriberLicense: string
  prescriberName: string
  facility: string
  eligibilityReference: string
  approvedAt: string
}

/** PosTransactionDeductibleGroup. */
export interface PosDeductibleGroup {
  groupCode: string
  description: string
  rate: number
  maxAmount: number
  calculated: number
  applied: number
  vat: number
}

/** PosTransactionPick (serial / batch / GS1 of one line). */
export interface PosPick {
  lineNumber: number
  pickIndex: number
  kind: 'GS1' | 'BATCH' | 'SERIAL'
  gtin: string | null
  serialNumber: string | null
  batch: string | null
  expiry: string | null
  quantity: number
  rsdState: string | null
}

/** PosTransactionRuleUnit (TransactionId, LineNumber, UnitIndex) — one unit of a line in the rule cart. */
export interface PosRuleUnit {
  lineNumber: number
  unitIndex: number
  ruleId: string
  role: 'TRIGGER' | 'REWARD' | 'NONE'
  discount: number
}

/** PosTransactionOrder (1:1) — the delivery link. */
export interface PosOrder {
  orderNo: string
  orderDate: string
  deliveryNo: string
  deliveryDocumentType: string
  deliveryType: string
  refDocumentType: string
  refDocumentSource: string
}

export interface PosReturnLineLink {
  returnTransactionId: string
  returnLineNumber: number
  originalTransactionId: string
  originalLineNumber: number
  quantity: number
  amount: number
}

export interface PosReturnTenderLink {
  returnTransactionId: string
  returnTenderNumber: number
  originalTransactionId: string
  originalTenderNumber: number
  amount: number
}

export interface PosRefundReservation {
  reservationId: string
  returnTransactionId: string
  originalTransactionId: string
  originalLineNumber: number
  quantity: number
  reservedAt: string
  releasedAt: string | null
  state: 'HELD' | 'CONSUMED' | 'RELEASED'
}

/** PosReceipt (unique TransactionId). */
export interface PosReceipt {
  invoiceNumber: string
  sequentialNumber: number
  zatcaQrBase64: string
  storeName: string
  storeNameAr: string
  vatNumber: string
  operatorName: string
  printedAt: string
  reprinted: boolean
  reprintedAt: string | null
  reprintCount: number
  reprintedByOperatorId: string | null
}

/** PosAuditEvent. */
export interface PosAuditEvent {
  eventId: string
  sequenceNumber: number
  timestamp: string
  action: string
  success: boolean
  isTraining: boolean
  operatorId: string
  registerId: string
  lineNumber: number | null
  reasonCode: string | null
  supervisorId: string | null
  beforeValue: string | null
  afterValue: string | null
  details: string | null
  otpMobile: string | null
}

/** PosIntegrationAttempt — joined by free-text TransactionReference (no FK). */
export interface PosIntegrationAttempt {
  attemptId: string
  transactionReference: string
  integration: string
  operation: string
  attemptNo: number
  startedAt: string
  finishedAt: string | null
  outcome: 'SUCCEEDED' | 'FAILED' | 'PENDING'
  httpStatus: number | null
  errorCode: string | null
  message: string | null
}

export interface PosRecall {
  recallId: string
  recalledAt: string
  registerId: string
  operatorId: string
  purpose: string
}

export interface PosSyncInboxRow {
  entityType: string
  entityId: string
  version: number
  stampedAt: string
  receivedAt: string
  appliedAt: string | null
  status: 'APPLIED' | 'DEFERRED' | 'ERROR'
}

/** Everything NOT in the mirror: each block names its source. */
export interface Outside {
  store: { code: string; name: string; nameAr: string; city: string; vatNumber: string }
  operators: Record<string, string>
  /** Shift: PosShiftTransactionLink gives the id; the shift's state is the store shift table. */
  shift: { shiftId: string; businessDay: string; status: 'OPEN' | 'CLOSED'; openedAt: string; closedAt: string | null; operatorId: string }
  /** Shadow RetailTrx: TrxNumber = ReceiptNumber + StoreCode, IsNewPos = 1. */
  shadow: { trxNumber: string; storeCode: string; isNewPos: boolean; trxStatus: number; writtenAt: string } | null
  /** IDocEntry / IDocDocument by (TrxNumber, StoreCode). */
  sap: { idocNumber: string; status: string; statusText: string; billingNumber: string | null; billingDate: string | null; postedAt: string | null } | null
  /** BillingProcessQueue / BillingHeader — delivery billing only (RefDocumentNo = delivery, RefInvoiceNo = TrxNumber). */
  billing: { queueId: string; status: string; billingHeaderId: string; refDocumentNo: string; refInvoiceNo: string; processedAt: string } | null
  /** Call-center submission (SubmissionReference). */
  callCenter: { submissionReference: string; agent: string; channel: string; submittedAt: string } | null
  /** Nphies undispense state, by authorization id. */
  nphies: { state: 'DISPENSED' | 'READY_TO_UNDISPENSE' | 'UNDISPENSED'; dispensedAt: string; note: string } | null
}

export interface PosTransaction {
  header: PosHeader
  lines: PosLine[]
  conditions: PosCondition[]
  tenders: PosTender[]
  coupons: PosCoupon[]
  insurance: PosInsurance | null
  deductibleGroups: PosDeductibleGroup[]
  picks: PosPick[]
  ruleUnits: PosRuleUnit[]
  order: PosOrder | null
  receipt: PosReceipt | null
  audit: PosAuditEvent[]
  integrations: PosIntegrationAttempt[]
  recalls: PosRecall[]
  syncInbox: PosSyncInboxRow[]
  returnLineLinks: PosReturnLineLink[]
  returnTenderLinks: PosReturnTenderLink[]
  refundReservations: PosRefundReservation[]
  outside: Outside
}

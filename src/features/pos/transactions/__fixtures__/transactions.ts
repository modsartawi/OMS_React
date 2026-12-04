/* Ticket 1013 vitest fixtures, moved from the approved prototype (oms-react prototype/pos-transaction-console a2aca640). Nine NewPos transactions that cross-link, in a Saudi pharmacy setting.
 *
 *  A  1208  sale: cash + mada, a bonus buy, a promotion, a coupon, a supervised discount, GS1 picks
 *  B  P001  delivery-billed sale (Hybris order → OMS delivery), prepaid online, later PARTLY returned
 *  C  2311  insurance (Tawuniya / Nphies) sale, FULLY returned → Ready to undispense
 *  CR 2311  the return of C
 *  D  1208  a return of two lines of B, refund routed back to the online tender
 *  EX 1208  an exchange pair (return leg of B's last Pampers + sale leg of the next size)
 *  F  1208  a call-center pickup invoice, manual-auth override, VOIDED by a supervisor, OMS callback failing
 *  G  1208  a suspended basket (promotions suppressed, unverified loyalty)
 *  H  2311  open at the till right now (claimed)
 *
 * Money is SAR, VAT 15 % (prescription medicines zero-rated). Receipt numbers follow the till's
 * `store-register-sequence` shape; ZATCA invoice numbers `INV…`, credit notes `CRN…`.
 * Times are local wall clock (the estate never uses UTC).
 */
import { auditTrail, headerCond, price, r2, scaleSpec, ulidAt, zatcaQr, type GroupSpec, type LineSpec, type Priced } from './build'
import type {
  Outside,
  PosHeader,
  PosIntegrationAttempt,
  PosPick,
  PosReceipt,
  PosSyncInboxRow,
  PosTender,
  PosTransaction,
} from './model'

// ── Master data (not in the mirror) ──────────────────────────────────────────
const STORES = {
  '1208': { code: '1208', name: 'Al-Dawaa Pharmacy — Olaya, Riyadh', nameAr: 'صيدلية الدواء — العليا، الرياض', city: 'Riyadh', vatNumber: '300055566600003' },
  P001: { code: 'P001', name: 'Al-Dawaa Online Fulfilment — Riyadh', nameAr: 'الدواء أونلاين — مركز التجهيز، الرياض', city: 'Riyadh', vatNumber: '300055566600003' },
  '2311': { code: '2311', name: 'Al-Dawaa Pharmacy — Faisaliyah, Dammam', nameAr: 'صيدلية الدواء — الفيصلية، الدمام', city: 'Dammam', vatNumber: '300055566600003' },
} as const
export type StoreCode = keyof typeof STORES
export const STORE_CODES = Object.keys(STORES) as StoreCode[]
export const storeName = (c: string) => (STORES as Record<string, { name: string }>)[c]?.name ?? c

export const OPERATORS: Record<string, string> = {
  '12081': 'Ahmed Saleh (pharmacist)',
  '12084': 'Noura Al-Otaibi (cashier)',
  '12085': 'Sara Al-Mutairi (cashier)',
  'S-12080': 'Khalid Al-Shehri (store manager)',
  '23115': 'Dr. Mona Al-Harbi (pharmacist)',
  'S-23110': 'Yousef Al-Ghamdi (supervisor)',
  'OMS-BILLER': 'OMS billing (system)',
}

// ── Little factories ─────────────────────────────────────────────────────────
const CUSTOMER_MOBILE = '0551234567'
const LOYALTY = { loyaltyId: '9100023456', loyaltyTier: 'GOLD', loyaltyMobile: CUSTOMER_MOBILE, loyaltyGroups: 'ARB, NOV26-CASHBACK', loyaltyUnverified: false }
const NO_LOYALTY = { loyaltyId: null, loyaltyTier: null, loyaltyMobile: null, loyaltyGroups: null, loyaltyUnverified: false }

function header(
  base: Partial<PosHeader> & Pick<PosHeader, 'transactionId' | 'storeId' | 'registerId' | 'operatorId' | 'openedAt' | 'receiptNumber' | 'shiftId'>,
  p: Priced,
  tenders: PosTender[],
): PosHeader {
  const tendered = r2(tenders.reduce((a, t) => a + t.amount, 0))
  const change = r2(tenders.reduce((a, t) => a + t.changeAmount, 0))
  const { patientPays: _patientPays, ...totals } = p.totals
  return {
    status: 'COMPLETED',
    customerId: null,
    currency: 'SAR',
    documentTypeId: 'ZPOS',
    receiptProfileId: 'SIMPLIFIED_TAX_INVOICE',
    salesOrganization: '1000',
    distributionChannel: '10',
    procedure: 'ZPOS01',
    isReturn: false,
    isTraining: false,
    isPromotionApplicable: true,
    isDeductibleApplicable: false,
    originalTransactionId: null,
    exchangeGroupId: null,
    exchangePairTransactionId: null,
    completedAt: null,
    pricingDate: base.openedAt.slice(0, 10),
    ...totals,
    totalTendered: tendered,
    totalApplied: tenders.length ? r2(tendered - change) : 0,
    totalChange: change,
    ...NO_LOYALTY,
    claimedByRegister: null,
    claimedByOperator: null,
    claimedAt: null,
    claimExpiresAt: null,
    transactionControl: 'NORMAL',
    departureCountry: null,
    pickDocumentNumber: null,
    pickDocumentRevision: null,
    pickEnforcement: null,
    submissionReference: null,
    recalledAt: null,
    suspendedAt: null,
    origin: 'STORE',
    promotionEngine: 'RULES_V2',
    ruleCartVersion: 7,
    rulePaidCartVersion: 7,
    ruleSessionClosed: true,
    ruleOfflineMode: false,
    promotionsSuppressed: false,
    ...base,
  } as PosHeader
}

function tender(n: number, type: string, amount: number, at: string, more: Partial<PosTender> = {}): PosTender {
  return {
    tenderNumber: n,
    tenderType: type,
    amount,
    changeAmount: 0,
    balanceDue: 0,
    isOverride: false,
    isRefund: false,
    cardBrand: null,
    cardNumber: null,
    cardType: null,
    entryMode: null,
    authorizationCode: null,
    referenceNumber: null,
    retrievalReferenceNumber: null,
    responseCode: null,
    terminalId: null,
    merchantId: null,
    acquirerBank: null,
    providerTransactionId: null,
    walletProvider: null,
    authorizedAt: null,
    authExpiresAt: null,
    originalTenderReference: null,
    offlinePaymentAttemptId: null,
    settlementState: 'SETTLED',
    overrideActorId: null,
    overrideReason: null,
    overrideStatus: null,
    tenderControl: 'A',
    isParked: false,
    settlesTenderNumber: null,
    recordedAt: at,
    parkedAmount: 0,
    routedAmount: 0,
    ...more,
  }
}

const mada = (terminal: string, rrn: string, auth: string, last4: string) => ({
  cardBrand: 'mada',
  cardNumber: `5888 45** **** ${last4}`,
  cardType: 'DEBIT',
  entryMode: 'CONTACTLESS',
  authorizationCode: auth,
  retrievalReferenceNumber: rrn,
  responseCode: '000',
  terminalId: terminal,
  merchantId: '600100012080',
  acquirerBank: 'Al Rajhi Bank (Geidea)',
})

function receipt(storeCode: StoreCode, invoiceNumber: string, seq: number, printedAt: string, operatorName: string, total: number, vat: number, reprint?: { at: string; by: string; count: number }): PosReceipt {
  const s = STORES[storeCode]
  return {
    invoiceNumber,
    sequentialNumber: seq,
    zatcaQrBase64: zatcaQr('Al-Dawaa Medical Services Co.', s.vatNumber, printedAt, total, vat),
    storeName: s.name,
    storeNameAr: s.nameAr,
    vatNumber: s.vatNumber,
    operatorName,
    printedAt,
    reprinted: !!reprint,
    reprintedAt: reprint?.at ?? null,
    reprintCount: reprint?.count ?? 0,
    reprintedByOperatorId: reprint?.by ?? null,
  }
}

function inbox(id: string, stampedAt: string, lagSeconds: number, entities: string[], deferred?: string): PosSyncInboxRow[] {
  const at = (iso: string, s: number) => {
    const d = new Date(iso)
    d.setSeconds(d.getSeconds() + s)
    const p = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  }
  return entities.map((e, i) => ({
    entityType: e,
    entityId: id,
    version: 1,
    stampedAt,
    receivedAt: at(stampedAt, lagSeconds + i),
    appliedAt: e === deferred ? at(stampedAt, lagSeconds + 95) : at(stampedAt, lagSeconds + i + 1),
    status: 'APPLIED',
  }))
}
const ENTITIES = ['PosTransactionHeader', 'PosTransactionLine', 'PosTransactionCondition', 'PosTransactionTender', 'PosReceipt', 'PosAuditEvent']

const attempt = (ref: string, integration: string, operation: string, startedAt: string, outcome: PosIntegrationAttempt['outcome'], more: Partial<PosIntegrationAttempt> = {}): PosIntegrationAttempt => ({
  attemptId: ulidAt(startedAt, `${ref}:${integration}:${operation}:${more.attemptNo ?? 1}`),
  transactionReference: ref,
  integration,
  operation,
  attemptNo: 1,
  startedAt,
  finishedAt: startedAt,
  outcome,
  httpStatus: outcome === 'SUCCEEDED' ? 200 : null,
  errorCode: null,
  message: null,
  ...more,
})

const outside = (storeCode: StoreCode, o: Partial<Outside> & Pick<Outside, 'shift'>): Outside => ({
  store: STORES[storeCode],
  operators: OPERATORS,
  shadow: null,
  sap: null,
  billing: null,
  callCenter: null,
  nphies: null,
  ...o,
})

const empty = {
  coupons: [],
  insurance: null,
  deductibleGroups: [],
  picks: [] as PosPick[],
  ruleUnits: [],
  order: null,
  recalls: [],
  integrations: [] as PosIntegrationAttempt[],
  returnLineLinks: [],
  returnTenderLinks: [],
  refundReservations: [],
}

// ═════════════════════════════════════════════════════════════════════════════
// A — store sale with promotion, bonus buy, coupon, supervised discount
// ═════════════════════════════════════════════════════════════════════════════
const A_OPEN = '2026-12-04T10:12:05'
const A_ID = ulidAt(A_OPEN, 'A')
const A_SPECS: LineSpec[] = [
  { material: '10001234', group: 'OTC-ANALG', desc: 'Panadol Extra 24 Tablets', descAr: 'بنادول إكسترا ٢٤ قرص', barcode: '6281086010139', qty: 2, unit: 13.5, vat: 0, category: 'OTC medicine', gs1: true, bby: { amount: 2.7, number: '4500123', name: 'BBY Panadol: buy 2, 2nd 20% off' }, atp: 41 },
  { material: '10045678', group: 'VIT-MULTI', desc: 'Centrum Adults 60 Tablets', descAr: 'سنتروم للبالغين ٦٠ قرص', barcode: '300054423467', qty: 1, unit: 89, vat: 15, category: 'Vitamins', promo: { amount: 17.8, number: '5001234', name: 'Vitamins week 20% off' }, atp: 12 },
  { material: '10078901', group: 'DERMO-CLN', desc: 'Cetaphil Gentle Skin Cleanser 473 ml', descAr: 'سيتافيل غسول لطيف للبشرة ٤٧٣ مل', barcode: '3499320009331', qty: 1, unit: 74, vat: 15, category: 'Dermocosmetics', coupon: { amount: 15, code: 'DAWAA15' }, atp: 7 },
  { material: '10023456', group: 'ORAL-TP', desc: 'Sensodyne Repair & Protect 75 ml', descAr: 'سنسوداين ريبير آند بروتكت ٧٥ مل', barcode: '5054563013251', qty: 2, unit: 18.25, vat: 15, category: 'Oral care', atp: 64 },
  { material: '10099887', group: 'DIAB-STRP', desc: 'Accu-Chek Instant Test Strips 50', descAr: 'شرائط أكيو-تشيك إنستنت ٥٠', barcode: '04015630982158', qty: 1, unit: 120, vat: 15, category: 'Diabetes care', gs1: true, salesDisc: 6, salesDiscReason: 'Manager discount 5% — damaged outer box', atp: 3 },
]
const A_PRICED = price(A_ID, A_SPECS, {
  headerConditions: [headerCond({ stepNumber: 970, conditionType: 'PRCB', conditionName: 'November cashback 5% (statistical, VAT-incl. ≥ 150)', conditionRate: 5, isStatistical: true, promotionNumber: 'NOV26-CB' })],
})
const A_GRAND = A_PRICED.totals.grandTotal
const A_CASH = r2(A_GRAND - 250)
const A_TENDERS = [
  tender(1, 'MADA', 250, '2026-12-04T10:15:58', { ...mada('60012081', '433810776512', '781245', '4417'), authorizedAt: '2026-12-04T10:16:02' }),
  tender(2, 'CASH', 100, '2026-12-04T10:16:31', { changeAmount: r2(100 - A_CASH) }),
]
const A: PosTransaction = {
  ...empty,
  header: header({ transactionId: A_ID, storeId: '1208', registerId: '0003', operatorId: '12081', openedAt: A_OPEN, completedAt: '2026-12-04T10:16:41', receiptNumber: '1208-0003-104417', shiftId: 'SH-1208-0003-20261204', ...LOYALTY, customerId: '9100023456', recalledAt: '2026-12-04T11:02:10' }, A_PRICED, A_TENDERS),
  lines: A_PRICED.lines,
  conditions: A_PRICED.conditions,
  tenders: A_TENDERS,
  coupons: [{ couponNumber: 1, couponCode: 'DAWAA15', campaignId: 'CMP-2026-118 · Winter skin', lineNumber: 3, discount: 15, redeemState: 'REDEEMED' }],
  picks: [
    { lineNumber: 1, pickIndex: 1, kind: 'GS1', gtin: '06281086010139', serialNumber: 'P7K2Q9X14', batch: 'BN4471', expiry: '2028-03-31', quantity: 1, rsdState: 'DISPENSED' },
    { lineNumber: 1, pickIndex: 2, kind: 'GS1', gtin: '06281086010139', serialNumber: 'P7K2Q9X15', batch: 'BN4471', expiry: '2028-03-31', quantity: 1, rsdState: 'DISPENSED' },
    { lineNumber: 5, pickIndex: 1, kind: 'GS1', gtin: '04015630982158', serialNumber: null, batch: '24K118', expiry: '2027-08-31', quantity: 1, rsdState: null },
  ],
  ruleUnits: [
    { lineNumber: 1, unitIndex: 0, ruleId: 'BBY 4500123', role: 'TRIGGER', discount: 0 },
    { lineNumber: 1, unitIndex: 1, ruleId: 'BBY 4500123', role: 'REWARD', discount: 2.7 },
    { lineNumber: 2, unitIndex: 0, ruleId: 'PROMO 5001234', role: 'REWARD', discount: 17.8 },
  ],
  receipt: receipt('1208', 'INV1208-2026-104417', 584231, '2026-12-04T10:16:41', 'Ahmed Saleh', A_GRAND, A_PRICED.totals.taxValue, { at: '2026-12-04T11:02:14', by: '12084', count: 1 }),
  audit: auditTrail(A_ID, '2026-12-04', '0003', [
    ['10:12:05', 'TRX_OPEN', '12081', { details: 'Walk-in sale' }],
    ['10:12:19', 'LOYALTY_ATTACH', '12081', { afterValue: '9100023456 · GOLD', details: 'By mobile 0551234567' }],
    ['10:12:21', 'OTP_SENT', '12081', { otpMobile: '05xxxx4567' }],
    ['10:12:44', 'OTP_VERIFIED', '12081', { otpMobile: '05xxxx4567' }],
    ['10:13:02', 'LINE_ADD', '12081', { lineNumber: 1, details: 'GS1 scan 06281086010139 · SN P7K2Q9X14' }],
    ['10:13:09', 'QTY_CHANGE', '12081', { lineNumber: 1, beforeValue: '1', afterValue: '2', details: 'GS1 scan · SN P7K2Q9X15' }],
    ['10:13:10', 'PROMOTION_APPLIED', '12081', { lineNumber: 1, afterValue: '-2.70', details: 'BBY 4500123' }],
    ['10:13:31', 'LINE_ADD', '12081', { lineNumber: 2, details: 'Scan 300054423467' }],
    ['10:13:31', 'PROMOTION_APPLIED', '12081', { lineNumber: 2, afterValue: '-17.80', details: 'Promotion 5001234' }],
    ['10:13:58', 'LINE_ADD', '12081', { lineNumber: 3, details: 'Scan 3499320009331' }],
    ['10:14:20', 'COUPON_APPLY', '12081', { lineNumber: 3, afterValue: '-15.00', details: 'DAWAA15 · CMP-2026-118' }],
    ['10:14:41', 'LINE_ADD', '12081', { lineNumber: 4, details: 'Scan 5054563013251 ×2' }],
    ['10:15:02', 'LINE_ADD', '12081', { lineNumber: 5, details: 'GS1 scan 04015630982158 · batch 24K118' }],
    ['10:15:20', 'PRICE_OVERRIDE_REQUEST', '12081', { lineNumber: 5, reasonCode: 'DMG_PACK', beforeValue: '120.00', afterValue: '114.00' }],
    ['10:15:39', 'SUPERVISOR_OVERRIDE', '12081', { lineNumber: 5, supervisorId: 'S-12080', reasonCode: 'DMG_PACK', beforeValue: '120.00', afterValue: '114.00', details: 'Discount 5% approved (badge)' }],
    ['10:15:41', 'DISCOUNT_APPLY', '12081', { lineNumber: 5, supervisorId: 'S-12080', reasonCode: 'DMG_PACK', afterValue: '-6.00' }],
    ['10:15:58', 'TENDER_ADD', '12081', { afterValue: 'MADA 250.00' }],
    ['10:16:02', 'TENDER_AUTH', '12081', { details: 'Geidea 60012081 · auth 781245 · RRN 433810776512' }],
    ['10:16:31', 'TENDER_ADD', '12081', { afterValue: `CASH 100.00 (change ${r2(100 - A_CASH).toFixed(2)})` }],
    ['10:16:33', 'DRAWER_OPEN', '12081'],
    ['10:16:41', 'TRX_COMPLETE', '12081', { afterValue: `${A_GRAND.toFixed(2)} SAR` }],
    ['10:16:42', 'RECEIPT_PRINT', '12081', { details: 'INV1208-2026-104417 · ICV 584231' }],
    ['11:02:10', 'TRX_RECALL', '12084', { details: 'Recalled for reprint' }],
    ['11:02:14', 'RECEIPT_REPRINT', '12084', { reasonCode: 'CUSTOMER_REQUEST', details: 'Copy 1 — customer needs it for employer claim' }],
  ]),
  integrations: [
    attempt('1208-0003-104417', 'GEIDEA', 'PURCHASE', '2026-12-04T10:15:59', 'SUCCEEDED', { finishedAt: '2026-12-04T10:16:02', message: 'APPROVED 000' }),
    attempt('1208-0003-104417', 'RSD', 'DISPENSE', '2026-12-04T10:16:42', 'SUCCEEDED', { finishedAt: '2026-12-04T10:16:44', message: '2 serials dispensed' }),
    attempt('1208-0003-104417', 'COUPONS', 'REDEEM', '2026-12-04T10:16:42', 'SUCCEEDED', { finishedAt: '2026-12-04T10:16:42', message: 'DAWAA15 redeemed' }),
    attempt('1208-0003-104417', 'LOYALTY', 'EARN', '2026-12-04T10:16:43', 'SUCCEEDED', { finishedAt: '2026-12-04T10:16:44', message: '+347 points · cashback 17.36 pending' }),
    attempt('1208-0003-104417', 'SMS', 'E_RECEIPT', '2026-12-04T10:16:45', 'SUCCEEDED', { finishedAt: '2026-12-04T10:16:47', message: 'Unifonic msg 88211873' }),
    attempt('1208-0003-104417', 'ZATCA', 'REPORT_SIMPLIFIED', '2026-12-04T10:21:00', 'SUCCEEDED', { finishedAt: '2026-12-04T10:21:02', message: 'REPORTED · hash 8f1c…e02a' }),
  ],
  recalls: [{ recallId: ulidAt('2026-12-04T11:02:10', 'A-recall'), recalledAt: '2026-12-04T11:02:10', registerId: '0003', operatorId: '12084', purpose: 'REPRINT' }],
  syncInbox: inbox(A_ID, '2026-12-04T10:16:41', 4, ENTITIES),
  outside: outside('1208', {
    shift: { shiftId: 'SH-1208-0003-20261204', businessDay: '2026-12-04', status: 'OPEN', openedAt: '2026-12-04T07:58:12', closedAt: null, operatorId: '12081' },
    shadow: { trxNumber: '1208-0003-104417', storeCode: '1208', isNewPos: true, trxStatus: 0, writtenAt: '2026-12-04T10:16:49' },
    sap: { idocNumber: '0000000412345678', status: '53', statusText: 'Application document posted', billingNumber: '9012351204', billingDate: '2026-12-04', postedAt: '2026-12-04T10:47:11' },
  }),
}

// ═════════════════════════════════════════════════════════════════════════════
// B — delivery-billed sale (Hybris order), prepaid online, later partly returned (D) and exchanged (EX)
// ═════════════════════════════════════════════════════════════════════════════
const B_OPEN = '2026-12-02T18:38:12'
const B_ID = ulidAt(B_OPEN, 'B')
const B_SPECS: LineSpec[] = [
  { material: '10034567', group: 'BABY-CARE', desc: 'Bepanthen Nappy Care Ointment 100 g', descAr: 'بيبانثين مرهم الحفاض ١٠٠ غ', barcode: '4008500130216', qty: 2, unit: 42, vat: 15, category: 'Baby care', promo: { amount: 8.4, number: '5009876', name: 'Baby week 10% off' }, pickable: true },
  { material: '10056789', group: 'BABY-DIAP', desc: 'Pampers Premium Care Size 4, 52 pcs', descAr: 'بامبرز بريميوم كير مقاس ٤، ٥٢ حفاض', barcode: '8006540792011', qty: 2, unit: 96, vat: 15, category: 'Diapers', bby: { amount: 24, number: '4500555', name: 'BBY Pampers: 2nd pack 25% off' }, pickable: true },
  { material: '10067890', group: 'VIT-D', desc: 'Jamieson Vitamin D3 5000 IU 60 Softgels', descAr: 'جاميسون فيتامين د٣ ٥٠٠٠ وحدة ٦٠ كبسولة', barcode: '064642078636', qty: 1, unit: 65, vat: 15, category: 'Vitamins', pickable: true },
  { material: '10011122', group: 'BABY-BATH', desc: "Johnson's Baby Shampoo 500 ml", descAr: 'جونسون شامبو الأطفال ٥٠٠ مل', barcode: '3574661517926', qty: 1, unit: 28.75, vat: 15, category: 'Baby care', pickable: true },
  { material: '90000012', group: 'SERVICE', desc: 'Delivery fee — Express (same day)', descAr: 'رسوم التوصيل — سريع', barcode: '', qty: 1, unit: 13.04, vat: 15, category: 'Service', lineType: 'SERVICE', feeCopy: { type: 'ZDLV', name: 'Delivery fee' } },
]
const B_PRICED = price(B_ID, B_SPECS, {
  headerConditions: [headerCond({ stepNumber: 140, conditionType: 'ZDLV', conditionName: 'Delivery fee (header — money is the RATE)', calculationType: 'B', conditionRate: 15 })],
})
const B_TENDERS = [
  tender(1, 'ONLINE', B_PRICED.totals.grandTotal, '2026-12-02T18:38:14', {
    cardBrand: 'VISA', cardNumber: '4847 83** **** 2291', cardType: 'CREDIT', entryMode: 'ECOM', walletProvider: 'APPLE_PAY',
    authorizationCode: '831477', providerTransactionId: 'TST2433601894512', referenceNumber: '1005561234', acquirerBank: 'PayTabs',
    authorizedAt: '2026-12-01T21:14:09', settlementState: 'CAPTURED',
  }),
]
const B: PosTransaction = {
  ...empty,
  header: header({ transactionId: B_ID, storeId: 'P001', registerId: '0091', operatorId: 'OMS-BILLER', openedAt: B_OPEN, completedAt: '2026-12-02T18:38:15', receiptNumber: 'P001-0091-008812', shiftId: 'SH-P001-0091-20261202', origin: 'HYBRIS', ...LOYALTY, customerId: '9100023456', pickDocumentNumber: 'PK-8007012345', pickDocumentRevision: 2, pickEnforcement: 'STRICT', distributionChannel: '20' }, B_PRICED, B_TENDERS),
  lines: B_PRICED.lines,
  conditions: B_PRICED.conditions,
  tenders: B_TENDERS,
  order: { orderNo: '1005561234', orderDate: '2026-12-01T21:13:40', deliveryNo: '8007012345', deliveryDocumentType: 'ZDLV', deliveryType: 'EXPRESS', refDocumentType: 'ORDER', refDocumentSource: 'HYBRIS' },
  picks: [
    { lineNumber: 1, pickIndex: 1, kind: 'BATCH', gtin: null, serialNumber: null, batch: 'BX55821', expiry: '2028-06-30', quantity: 2, rsdState: null },
    { lineNumber: 3, pickIndex: 1, kind: 'BATCH', gtin: null, serialNumber: null, batch: 'JD3-2409', expiry: '2027-09-30', quantity: 1, rsdState: null },
  ],
  ruleUnits: [
    { lineNumber: 2, unitIndex: 0, ruleId: 'BBY 4500555', role: 'TRIGGER', discount: 0 },
    { lineNumber: 2, unitIndex: 1, ruleId: 'BBY 4500555', role: 'REWARD', discount: 24 },
  ],
  receipt: receipt('P001', 'INVP001-2026-008812', 120477, '2026-12-02T18:38:15', 'OMS billing', B_PRICED.totals.grandTotal, B_PRICED.totals.taxValue),
  audit: auditTrail(B_ID, '2026-12-02', '0091', [
    ['18:38:12', 'TRX_OPEN', 'OMS-BILLER', { details: 'Billing of delivery 8007012345 (order 1005561234)' }],
    ['18:38:12', 'PICK_DOCUMENT_BIND', 'OMS-BILLER', { afterValue: 'PK-8007012345 rev 2', details: 'Enforcement STRICT' }],
    ['18:38:13', 'LINE_ADD', 'OMS-BILLER', { details: '5 lines from the delivery document' }],
    ['18:38:13', 'PROMOTION_APPLIED', 'OMS-BILLER', { lineNumber: 1, afterValue: '-8.40', details: 'Promotion 5009876' }],
    ['18:38:13', 'PROMOTION_APPLIED', 'OMS-BILLER', { lineNumber: 2, afterValue: '-24.00', details: 'BBY 4500555' }],
    ['18:38:14', 'TENDER_ADD', 'OMS-BILLER', { afterValue: `ONLINE ${B_PRICED.totals.grandTotal.toFixed(2)}`, details: 'Prepaid · PayTabs TST2433601894512' }],
    ['18:38:15', 'TRX_COMPLETE', 'OMS-BILLER', { afterValue: `${B_PRICED.totals.grandTotal.toFixed(2)} SAR` }],
    ['18:38:15', 'RECEIPT_PRINT', 'OMS-BILLER', { details: 'Packed with the delivery' }],
    ['2026-12-03T17:19:40', 'TRX_RECALL', '12081', { registerId: '0003', details: 'Return lookup from store 1208' }],
    ['2026-12-04T12:28:03', 'TRX_RECALL', '12081', { registerId: '0003', details: 'Exchange lookup from store 1208' }],
  ]),
  integrations: [
    attempt('P001-0091-008812', 'LOYALTY', 'EARN', '2026-12-02T18:38:16', 'SUCCEEDED', { finishedAt: '2026-12-02T18:38:17', message: '+403 points' }),
    attempt('P001-0091-008812', 'ZATCA', 'REPORT_SIMPLIFIED', '2026-12-02T18:45:00', 'SUCCEEDED', { finishedAt: '2026-12-02T18:45:01' }),
  ],
  recalls: [
    { recallId: ulidAt('2026-12-03T17:19:40', 'B-r1'), recalledAt: '2026-12-03T17:19:40', registerId: '0003', operatorId: '12081', purpose: 'RETURN_LOOKUP' },
    { recallId: ulidAt('2026-12-04T12:28:03', 'B-r2'), recalledAt: '2026-12-04T12:28:03', registerId: '0003', operatorId: '12081', purpose: 'EXCHANGE_LOOKUP' },
  ],
  syncInbox: inbox(B_ID, '2026-12-02T18:38:15', 2, ENTITIES),
  outside: outside('P001', {
    shift: { shiftId: 'SH-P001-0091-20261202', businessDay: '2026-12-02', status: 'CLOSED', openedAt: '2026-12-02T00:00:05', closedAt: '2026-12-02T23:59:50', operatorId: 'OMS-BILLER' },
    shadow: { trxNumber: 'P001-0091-008812', storeCode: 'P001', isNewPos: true, trxStatus: 0, writtenAt: '2026-12-02T18:38:20' },
    sap: { idocNumber: '0000000412298810', status: '53', statusText: 'Application document posted', billingNumber: '9012347710', billingDate: '2026-12-02', postedAt: '2026-12-02T19:05:31' },
    billing: { queueId: 'BPQ-01JE7Y2QX4', status: 'PROCESSED', billingHeaderId: 'BH-8007012345-1', refDocumentNo: '8007012345', refInvoiceNo: 'P001-0091-008812', processedAt: '2026-12-02T18:38:16' },
  }),
}

// ═════════════════════════════════════════════════════════════════════════════
// D — a return of two lines of B at store 1208, refund routed to the online tender
// ═════════════════════════════════════════════════════════════════════════════
const D_OPEN = '2026-12-03T17:19:31'
const D_ID = ulidAt(D_OPEN, 'D')
const D_PRICED = price(D_ID, [scaleSpec(B_SPECS[1], 1), scaleSpec(B_SPECS[2], 1), scaleSpec(B_SPECS[0], 1)], {
  refs: { isReturn: true, originalTransactionId: B_ID, originalLineNumbers: [2, 3, 1], returnReason: 'DAMAGED', voidedLineNumbers: [3] },
})
D_PRICED.lines[1].returnReasonCode = 'CHANGED_MIND'
D_PRICED.lines[2].returnReasonCode = 'CHANGED_MIND'
const D_TENDERS = [
  tender(1, 'ONLINE', D_PRICED.totals.grandTotal, '2026-12-03T17:22:48', {
    isRefund: true, cardBrand: 'VISA', cardNumber: '4847 83** **** 2291', walletProvider: 'APPLE_PAY', originalTenderReference: 'P001-0091-008812 / tender 1',
    providerTransactionId: 'TST2433702110093', settlementState: 'ROUTED_TO_OMS', routedAmount: D_PRICED.totals.grandTotal, referenceNumber: 'RFD-8007012345-1',
  }),
]
const D: PosTransaction = {
  ...empty,
  header: header({ transactionId: D_ID, storeId: '1208', registerId: '0003', operatorId: '12081', openedAt: D_OPEN, completedAt: '2026-12-03T17:23:05', receiptNumber: '1208-0003-104381', shiftId: 'SH-1208-0003-20261203', isReturn: true, originalTransactionId: B_ID, documentTypeId: 'ZPRE', receiptProfileId: 'SIMPLIFIED_CREDIT_NOTE', ...LOYALTY, customerId: '9100023456' }, D_PRICED, D_TENDERS),
  lines: D_PRICED.lines,
  conditions: D_PRICED.conditions,
  tenders: D_TENDERS,
  receipt: receipt('1208', 'CRN1208-2026-104381', 584102, '2026-12-03T17:23:05', 'Ahmed Saleh', D_PRICED.totals.grandTotal, D_PRICED.totals.taxValue),
  returnLineLinks: [
    { returnTransactionId: D_ID, returnLineNumber: 1, originalTransactionId: B_ID, originalLineNumber: 2, quantity: 1, amount: D_PRICED.lines[0].grandTotal },
    { returnTransactionId: D_ID, returnLineNumber: 2, originalTransactionId: B_ID, originalLineNumber: 3, quantity: 1, amount: D_PRICED.lines[1].grandTotal },
  ],
  returnTenderLinks: [{ returnTransactionId: D_ID, returnTenderNumber: 1, originalTransactionId: B_ID, originalTenderNumber: 1, amount: D_PRICED.totals.grandTotal }],
  refundReservations: [
    { reservationId: ulidAt('2026-12-03T17:20:02', 'D-res1'), returnTransactionId: D_ID, originalTransactionId: B_ID, originalLineNumber: 2, quantity: 1, reservedAt: '2026-12-03T17:20:02', releasedAt: '2026-12-03T17:23:05', state: 'CONSUMED' },
    { reservationId: ulidAt('2026-12-03T17:20:15', 'D-res2'), returnTransactionId: D_ID, originalTransactionId: B_ID, originalLineNumber: 3, quantity: 1, reservedAt: '2026-12-03T17:20:15', releasedAt: '2026-12-03T17:23:05', state: 'CONSUMED' },
    { reservationId: ulidAt('2026-12-03T17:20:30', 'D-res3'), returnTransactionId: D_ID, originalTransactionId: B_ID, originalLineNumber: 1, quantity: 1, reservedAt: '2026-12-03T17:20:30', releasedAt: '2026-12-03T17:21:12', state: 'RELEASED' },
  ],
  audit: auditTrail(D_ID, '2026-12-03', '0003', [
    ['17:19:31', 'TRX_OPEN', '12081', { details: 'Return' }],
    ['17:19:40', 'RETURN_LOOKUP', '12081', { details: 'By delivery 8007012345 → P001-0091-008812' }],
    ['17:20:02', 'RETURN_LINE_ADD', '12081', { lineNumber: 1, reasonCode: 'DAMAGED', details: 'Original line 2 · Pampers S4 × 1 · torn pack' }],
    ['17:20:15', 'RETURN_LINE_ADD', '12081', { lineNumber: 2, reasonCode: 'CHANGED_MIND', details: 'Original line 3 · Vitamin D3 × 1 · sealed' }],
    ['17:20:30', 'RETURN_LINE_ADD', '12081', { lineNumber: 3, reasonCode: 'CHANGED_MIND', details: 'Original line 1 · Bepanthen × 1' }],
    ['17:21:12', 'LINE_VOID', '12081', { lineNumber: 3, beforeValue: 'Bepanthen × 1', afterValue: '—', details: 'Opened tube — not returnable; reservation released' }],
    ['17:22:30', 'SUPERVISOR_OVERRIDE', '12081', { supervisorId: 'S-12080', reasonCode: 'REFUND_TO_ORIGINAL_ONLINE', details: 'Refund routed to the online payment (no cash for prepaid)' }],
    ['17:22:48', 'TENDER_ADD', '12081', { afterValue: `ONLINE refund ${D_PRICED.totals.grandTotal.toFixed(2)}`, details: 'Routed to OMS refund RFD-8007012345-1' }],
    ['17:23:05', 'TRX_COMPLETE', '12081', { afterValue: `-${D_PRICED.totals.grandTotal.toFixed(2)} SAR` }],
    ['17:23:06', 'RECEIPT_PRINT', '12081', { details: 'Credit note CRN1208-2026-104381' }],
  ]),
  integrations: [
    attempt('1208-0003-104381', 'OMS', 'ROUTE_REFUND', '2026-12-03T17:22:49', 'SUCCEEDED', { finishedAt: '2026-12-03T17:22:51', message: 'RFD-8007012345-1 accepted · PayTabs refund queued' }),
    attempt('1208-0003-104381', 'LOYALTY', 'REVERSE_EARN', '2026-12-03T17:23:06', 'SUCCEEDED', { finishedAt: '2026-12-03T17:23:07', message: '-171 points' }),
    attempt('1208-0003-104381', 'ZATCA', 'REPORT_CREDIT_NOTE', '2026-12-03T17:30:00', 'SUCCEEDED', { finishedAt: '2026-12-03T17:30:02' }),
  ],
  syncInbox: inbox(D_ID, '2026-12-03T17:23:05', 6, ENTITIES),
  outside: outside('1208', {
    shift: { shiftId: 'SH-1208-0003-20261203', businessDay: '2026-12-03', status: 'CLOSED', openedAt: '2026-12-03T07:55:40', closedAt: '2026-12-03T23:41:18', operatorId: '12081' },
    shadow: { trxNumber: '1208-0003-104381', storeCode: '1208', isNewPos: true, trxStatus: 0, writtenAt: '2026-12-03T17:23:11' },
    sap: { idocNumber: '0000000412321154', status: '53', statusText: 'Application document posted', billingNumber: '9012349988', billingDate: '2026-12-03', postedAt: '2026-12-03T17:52:40' },
  }),
}

// ═════════════════════════════════════════════════════════════════════════════
// EX — exchange pair: return leg (B line 2, the last Pampers S4) + sale leg (Pampers S5)
// ═════════════════════════════════════════════════════════════════════════════
const EXR_OPEN = '2026-12-04T12:27:50'
const EXR_ID = ulidAt(EXR_OPEN, 'EXR')
const EXS_ID = ulidAt('2026-12-04T12:29:31', 'EXS')
const EX_GROUP = ulidAt(EXR_OPEN, 'EXG')
const EXR_PRICED = price(EXR_ID, [scaleSpec(B_SPECS[1], 1)], { refs: { isReturn: true, originalTransactionId: B_ID, originalLineNumbers: [2], returnReason: 'WRONG_SIZE' } })
const EXS_PRICED = price(EXS_ID, [
  { material: '10056790', group: 'BABY-DIAP', desc: 'Pampers Premium Care Size 5, 42 pcs', descAr: 'بامبرز بريميوم كير مقاس ٥، ٤٢ حفاض', barcode: '8006540792028', qty: 1, unit: 96, vat: 15, category: 'Diapers', atp: 9 },
])
const EX_CREDIT = EXR_PRICED.totals.grandTotal
const EXR_TENDERS = [tender(1, 'EXCHANGE_CREDIT', EX_CREDIT, '2026-12-04T12:29:20', { isRefund: true, originalTenderReference: 'P001-0091-008812 / tender 1', settlementState: 'CARRIED_TO_PAIR' })]
const EXS_TENDERS = [
  tender(1, 'EXCHANGE_CREDIT', EX_CREDIT, '2026-12-04T12:29:31', { settlesTenderNumber: 1, referenceNumber: '1208-0003-104433 / tender 1' }),
  tender(2, 'MADA', r2(EXS_PRICED.totals.grandTotal - EX_CREDIT), '2026-12-04T12:30:02', { ...mada('60012081', '433812209931', '552190', '4417'), authorizedAt: '2026-12-04T12:30:05' }),
]
const EXR: PosTransaction = {
  ...empty,
  header: header({ transactionId: EXR_ID, storeId: '1208', registerId: '0003', operatorId: '12081', openedAt: EXR_OPEN, completedAt: '2026-12-04T12:29:20', receiptNumber: '1208-0003-104433', shiftId: 'SH-1208-0003-20261204', isReturn: true, originalTransactionId: B_ID, exchangeGroupId: EX_GROUP, exchangePairTransactionId: EXS_ID, documentTypeId: 'ZPRE', receiptProfileId: 'SIMPLIFIED_CREDIT_NOTE', ...LOYALTY, customerId: '9100023456' }, EXR_PRICED, EXR_TENDERS),
  lines: EXR_PRICED.lines,
  conditions: EXR_PRICED.conditions,
  tenders: EXR_TENDERS,
  receipt: receipt('1208', 'CRN1208-2026-104433', 584247, '2026-12-04T12:29:20', 'Ahmed Saleh', EX_CREDIT, EXR_PRICED.totals.taxValue),
  returnLineLinks: [{ returnTransactionId: EXR_ID, returnLineNumber: 1, originalTransactionId: B_ID, originalLineNumber: 2, quantity: 1, amount: EX_CREDIT }],
  returnTenderLinks: [{ returnTransactionId: EXR_ID, returnTenderNumber: 1, originalTransactionId: B_ID, originalTenderNumber: 1, amount: EX_CREDIT }],
  refundReservations: [{ reservationId: ulidAt('2026-12-04T12:28:20', 'EX-res'), returnTransactionId: EXR_ID, originalTransactionId: B_ID, originalLineNumber: 2, quantity: 1, reservedAt: '2026-12-04T12:28:20', releasedAt: '2026-12-04T12:29:20', state: 'CONSUMED' }],
  audit: auditTrail(EXR_ID, '2026-12-04', '0003', [
    ['12:27:50', 'TRX_OPEN', '12081', { details: 'Exchange — return leg' }],
    ['12:28:03', 'RETURN_LOOKUP', '12081', { details: 'By mobile 0551234567 → P001-0091-008812' }],
    ['12:28:20', 'RETURN_LINE_ADD', '12081', { lineNumber: 1, reasonCode: 'WRONG_SIZE', details: 'Original line 2 · Pampers S4 × 1 (unopened)' }],
    ['12:29:20', 'EXCHANGE_LINK', '12081', { afterValue: '1208-0003-104434', details: 'Credit carried to the sale leg' }],
    ['12:29:20', 'TRX_COMPLETE', '12081', { afterValue: `-${EX_CREDIT.toFixed(2)} SAR` }],
  ]),
  integrations: [attempt('1208-0003-104433', 'ZATCA', 'REPORT_CREDIT_NOTE', '2026-12-04T12:35:00', 'SUCCEEDED', { finishedAt: '2026-12-04T12:35:01' })],
  syncInbox: inbox(EXR_ID, '2026-12-04T12:29:20', 3, ENTITIES),
  outside: outside('1208', {
    shift: A.outside.shift,
    shadow: { trxNumber: '1208-0003-104433', storeCode: '1208', isNewPos: true, trxStatus: 0, writtenAt: '2026-12-04T12:29:31' },
    sap: { idocNumber: '0000000412350021', status: '64', statusText: 'IDoc ready to be transferred to application', billingNumber: null, billingDate: null, postedAt: null },
  }),
}
const EXS: PosTransaction = {
  ...empty,
  header: header({ transactionId: EXS_ID, storeId: '1208', registerId: '0003', operatorId: '12081', openedAt: '2026-12-04T12:29:31', completedAt: '2026-12-04T12:30:09', receiptNumber: '1208-0003-104434', shiftId: 'SH-1208-0003-20261204', exchangeGroupId: EX_GROUP, exchangePairTransactionId: EXR_ID, ...LOYALTY, customerId: '9100023456' }, EXS_PRICED, EXS_TENDERS),
  lines: EXS_PRICED.lines,
  conditions: EXS_PRICED.conditions,
  tenders: EXS_TENDERS,
  receipt: receipt('1208', 'INV1208-2026-104434', 584248, '2026-12-04T12:30:09', 'Ahmed Saleh', EXS_PRICED.totals.grandTotal, EXS_PRICED.totals.taxValue),
  audit: auditTrail(EXS_ID, '2026-12-04', '0003', [
    ['12:29:31', 'TRX_OPEN', '12081', { details: 'Exchange — sale leg' }],
    ['12:29:31', 'TENDER_ADD', '12081', { afterValue: `EXCHANGE_CREDIT ${EX_CREDIT.toFixed(2)}`, details: 'From 1208-0003-104433' }],
    ['12:29:44', 'LINE_ADD', '12081', { lineNumber: 1, details: 'Scan 8006540792028' }],
    ['12:30:02', 'TENDER_ADD', '12081', { afterValue: `MADA ${r2(EXS_PRICED.totals.grandTotal - EX_CREDIT).toFixed(2)}` }],
    ['12:30:05', 'TENDER_AUTH', '12081', { details: 'Geidea 60012081 · auth 552190' }],
    ['12:30:09', 'TRX_COMPLETE', '12081', { afterValue: `${EXS_PRICED.totals.grandTotal.toFixed(2)} SAR` }],
    ['12:30:10', 'RECEIPT_PRINT', '12081'],
  ]),
  integrations: [
    attempt('1208-0003-104434', 'GEIDEA', 'PURCHASE', '2026-12-04T12:30:03', 'SUCCEEDED', { finishedAt: '2026-12-04T12:30:05' }),
    attempt('1208-0003-104434', 'LOYALTY', 'EARN', '2026-12-04T12:30:10', 'SUCCEEDED', { message: '+14 points (difference only)' }),
    attempt('1208-0003-104434', 'ZATCA', 'REPORT_SIMPLIFIED', '2026-12-04T12:35:00', 'SUCCEEDED'),
  ],
  syncInbox: inbox(EXS_ID, '2026-12-04T12:30:09', 3, ENTITIES),
  outside: outside('1208', {
    shift: A.outside.shift,
    shadow: { trxNumber: '1208-0003-104434', storeCode: '1208', isNewPos: true, trxStatus: 0, writtenAt: '2026-12-04T12:30:15' },
    sap: { idocNumber: '0000000412350022', status: '64', statusText: 'IDoc ready to be transferred to application', billingNumber: null, billingDate: null, postedAt: null },
  }),
}

// ═════════════════════════════════════════════════════════════════════════════
// C — insurance (Tawuniya, Nphies) sale, fully returned by CR → Ready to undispense
// ═════════════════════════════════════════════════════════════════════════════
const C_OPEN = '2026-11-29T19:05:22'
const C_ID = ulidAt(C_OPEN, 'C')
const CR_ID = ulidAt('2026-12-01T10:36:05', 'CR')
const C_GROUPS: GroupSpec[] = [
  { code: 'MED', description: 'Medicines — 20 % patient share, max 30.00 per visit', rate: 20, maxAmount: 30 },
  { code: 'SUP', description: 'Diabetic supplies — 10 % patient share', rate: 10, maxAmount: 0 },
]
const C_SPECS: LineSpec[] = [
  { material: '10088001', group: 'RX-DIAB', matType: 'ZFAR', desc: 'Glucophage XR 750 mg 30 Tablets', descAr: 'جلوكوفاج إكس آر ٧٥٠ ملغ ٣٠ قرص', barcode: '6281100060117', qty: 3, unit: 23.4, vat: 0, category: 'Prescription', gs1: true, ins: { group: 'MED', category: 'CHRONIC' }, daysSupply: 90, diagnosis: 'E11.9 Type 2 diabetes mellitus' },
  { material: '10088002', group: 'RX-LIPID', matType: 'ZFAR', desc: 'Lipitor 20 mg 30 Tablets', descAr: 'ليبيتور ٢٠ ملغ ٣٠ قرص', barcode: '6281100071229', qty: 1, unit: 89.6, vat: 0, category: 'Prescription', gs1: true, ins: { group: 'MED', category: 'CHRONIC' }, daysSupply: 30, diagnosis: 'E78.5 Hyperlipidaemia' },
  { material: '10088003', group: 'RX-DIAB', matType: 'ZFAR', desc: 'Januvia 100 mg 28 Tablets', descAr: 'جانوفيا ١٠٠ ملغ ٢٨ قرص', barcode: '6281100082447', qty: 1, unit: 198.5, vat: 0, category: 'Prescription', gs1: true, ins: { group: 'MED', category: 'CHRONIC' }, daysSupply: 28, diagnosis: 'E11.9 Type 2 diabetes mellitus', pharmacistReason: 'Brand as prescribed — no generic in stock' },
  { material: '10088004', group: 'DIAB-STRP', desc: 'Accu-Chek Guide Test Strips 50', descAr: 'شرائط أكيو-تشيك جايد ٥٠', barcode: '04015630982271', qty: 2, unit: 95, vat: 15, category: 'Diabetes care', gs1: true, ins: { group: 'SUP', category: 'SUPPLIES', approvedQty: 2 }, daysSupply: 50 },
  { material: '10012009', group: 'DERMO-BODY', desc: 'Vaseline Intensive Care Lotion 400 ml', descAr: 'فازلين لوشن العناية المكثفة ٤٠٠ مل', barcode: '6001087357005', qty: 1, unit: 24, vat: 15, category: 'Body care', ins: 'uncovered' },
]
const C_PRICED = price(C_ID, C_SPECS, { groups: C_GROUPS })
const C_PATIENT = C_PRICED.totals.patientPays
const C_TENDERS = [tender(1, 'MADA', C_PATIENT, '2026-11-29T19:11:40', { ...mada('60023112', '433315540127', '220981', '9032'), authorizedAt: '2026-11-29T19:11:44' })]
const C_INS = {
  payerCode: 'TAW', payerName: 'Tawuniya (The Company for Cooperative Insurance)', actionType: 'DISPENSE', insuranceType: 'NPHIES',
  referenceNumber: 'PA-7781203', authorizationId: '230045871', patientId: '1098765432', patientName: 'Abdulrahman M. Al-Dossary',
  memberCardNumber: 'TAW-30227781', policyNumber: '15100412', policyClass: 'B', prescriberLicense: '18RM0045123', prescriberName: 'Dr. Hisham Al-Zahrani',
  facility: 'Dr. Sulaiman Al Habib Hospital — Al Khobar', eligibilityReference: 'ELG-20261129-118842', approvedAt: '2026-11-29T19:08:51',
}
const C_PICKS: PosPick[] = [
  { lineNumber: 1, pickIndex: 1, kind: 'GS1', gtin: '06281100060117', serialNumber: '2M8Q1X7740', batch: 'GX2409A', expiry: '2027-10-31', quantity: 1, rsdState: 'DISPENSED' },
  { lineNumber: 1, pickIndex: 2, kind: 'GS1', gtin: '06281100060117', serialNumber: '2M8Q1X7741', batch: 'GX2409A', expiry: '2027-10-31', quantity: 1, rsdState: 'DISPENSED' },
  { lineNumber: 1, pickIndex: 3, kind: 'GS1', gtin: '06281100060117', serialNumber: '2M8Q1X7759', batch: 'GX2409A', expiry: '2027-10-31', quantity: 1, rsdState: 'DISPENSED' },
  { lineNumber: 2, pickIndex: 1, kind: 'GS1', gtin: '06281100071229', serialNumber: 'LP20K55102', batch: 'FK7731', expiry: '2028-01-31', quantity: 1, rsdState: 'DISPENSED' },
  { lineNumber: 3, pickIndex: 1, kind: 'GS1', gtin: '06281100082447', serialNumber: 'JNV0098812', batch: 'U019871', expiry: '2027-05-31', quantity: 1, rsdState: 'DISPENSED' },
  { lineNumber: 4, pickIndex: 1, kind: 'GS1', gtin: '04015630982271', serialNumber: null, batch: '25B047', expiry: '2027-12-31', quantity: 2, rsdState: null },
]
const C: PosTransaction = {
  ...empty,
  header: header({ transactionId: C_ID, storeId: '2311', registerId: '0002', operatorId: '23115', openedAt: C_OPEN, completedAt: '2026-11-29T19:11:52', receiptNumber: '2311-0002-077154', shiftId: 'SH-2311-0002-20261129', isDeductibleApplicable: true, isPromotionApplicable: false, customerId: '1098765432', loyaltyMobile: '0567788123', loyaltyId: '9100087712', loyaltyTier: 'SILVER', loyaltyGroups: 'INSURED', loyaltyUnverified: false }, C_PRICED, C_TENDERS),
  lines: C_PRICED.lines,
  conditions: C_PRICED.conditions,
  tenders: C_TENDERS,
  insurance: C_INS,
  deductibleGroups: C_PRICED.groups,
  picks: C_PICKS,
  receipt: receipt('2311', 'INV2311-2026-077154', 310988, '2026-11-29T19:11:52', 'Dr. Mona Al-Harbi', C_PRICED.totals.grandTotal, C_PRICED.totals.taxValue),
  audit: auditTrail(C_ID, '2026-11-29', '0002', [
    ['19:05:22', 'TRX_OPEN', '23115', { details: 'Insurance sale' }],
    ['19:05:40', 'INSURANCE_ATTACH', '23115', { afterValue: 'TAW · class B · 1098765432' }],
    ['19:05:58', 'INSURANCE_ELIGIBILITY', '23115', { details: 'Nphies eligibility ELG-20261129-118842 · ACTIVE' }],
    ['19:06:30', 'LINE_ADD', '23115', { lineNumber: 1, details: 'GS1 × 3 · E11.9 · 90 days' }],
    ['19:06:51', 'LINE_ADD', '23115', { lineNumber: 2, details: 'GS1 · E78.5 · 30 days' }],
    ['19:07:10', 'LINE_ADD', '23115', { lineNumber: 3, details: 'GS1 · brand as prescribed' }],
    ['19:07:32', 'LINE_ADD', '23115', { lineNumber: 4, details: 'GS1 batch 25B047 × 2' }],
    ['19:07:49', 'LINE_ADD', '23115', { lineNumber: 5, details: 'Not covered — patient pays in full' }],
    ['19:08:02', 'INSURANCE_SUBMIT', '23115', { details: 'Nphies pre-authorization request (5 lines)' }],
    ['19:08:51', 'INSURANCE_APPROVAL', '23115', { afterValue: 'PA-7781203 · auth 230045871', details: '4 approved · 1 not covered' }],
    ['19:09:05', 'DEDUCTIBLE_CAP', '23115', { details: 'MED group capped at 30.00 (calculated 71.66)' }],
    ['19:11:40', 'TENDER_ADD', '23115', { afterValue: `MADA ${C_PATIENT.toFixed(2)} (patient share)` }],
    ['19:11:44', 'TENDER_AUTH', '23115', { details: 'Geidea 60023112 · auth 220981' }],
    ['19:11:52', 'TRX_COMPLETE', '23115', { afterValue: `${C_PRICED.totals.grandTotal.toFixed(2)} SAR (patient ${C_PATIENT.toFixed(2)})` }],
    ['19:11:53', 'RECEIPT_PRINT', '23115'],
    ['2026-12-01T10:36:12', 'TRX_RECALL', '23115', { details: 'Return lookup' }],
  ]),
  integrations: [
    attempt('2311-0002-077154', 'NPHIES', 'ELIGIBILITY', '2026-11-29T19:05:41', 'SUCCEEDED', { finishedAt: '2026-11-29T19:05:58', message: 'ACTIVE · TAW class B' }),
    attempt('2311-0002-077154', 'NPHIES', 'PRIOR_AUTH', '2026-11-29T19:08:02', 'SUCCEEDED', { finishedAt: '2026-11-29T19:08:51', message: 'approved 230045871' }),
    attempt('2311-0002-077154', 'GEIDEA', 'PURCHASE', '2026-11-29T19:11:41', 'SUCCEEDED', { finishedAt: '2026-11-29T19:11:44' }),
    attempt('2311-0002-077154', 'RSD', 'DISPENSE', '2026-11-29T19:11:53', 'FAILED', { finishedAt: '2026-11-29T19:12:03', httpStatus: 503, errorCode: 'RSD-TIMEOUT', message: 'SFDA RSD did not answer in 10 s' }),
    attempt('2311-0002-077154', 'RSD', 'DISPENSE', '2026-11-29T19:13:53', 'SUCCEEDED', { attemptNo: 2, finishedAt: '2026-11-29T19:13:55', message: '5 serials dispensed' }),
    attempt('2311-0002-077154', 'NPHIES', 'DISPENSE', '2026-11-29T19:11:54', 'SUCCEEDED', { finishedAt: '2026-11-29T19:11:58' }),
    attempt('2311-0002-077154', 'ZATCA', 'REPORT_SIMPLIFIED', '2026-11-29T19:20:00', 'SUCCEEDED'),
  ],
  recalls: [{ recallId: ulidAt('2026-12-01T10:36:12', 'C-r'), recalledAt: '2026-12-01T10:36:12', registerId: '0002', operatorId: '23115', purpose: 'RETURN_LOOKUP' }],
  syncInbox: inbox(C_ID, '2026-11-29T19:11:52', 5, [...ENTITIES, 'PosTransactionInsurance', 'PosTransactionPick']),
  outside: outside('2311', {
    shift: { shiftId: 'SH-2311-0002-20261129', businessDay: '2026-11-29', status: 'CLOSED', openedAt: '2026-11-29T15:58:20', closedAt: '2026-11-30T00:12:44', operatorId: '23115' },
    shadow: { trxNumber: '2311-0002-077154', storeCode: '2311', isNewPos: true, trxStatus: 0, writtenAt: '2026-11-29T19:12:01' },
    sap: { idocNumber: '0000000412190044', status: '53', statusText: 'Application document posted', billingNumber: '9012339120', billingDate: '2026-11-29', postedAt: '2026-11-29T20:02:15' },
    nphies: { state: 'READY_TO_UNDISPENSE', dispensedAt: '2026-11-29T19:11:58', note: 'Fully returned 2026-12-01; the claim still shows dispensed at Nphies' },
  }),
}
const CR_PRICED = price(CR_ID, C_SPECS, { groups: C_GROUPS, refs: { isReturn: true, originalTransactionId: C_ID, originalLineNumbers: [1, 2, 3, 4, 5], returnReason: 'RX_CHANGED' } })
const CR_TENDERS = [tender(1, 'MADA', CR_PRICED.totals.patientPays, '2026-12-01T10:40:31', { ...mada('60023112', '433501120876', '640118', '9032'), isRefund: true, originalTenderReference: '2311-0002-077154 / tender 1', authorizedAt: '2026-12-01T10:40:36' })]
const CR: PosTransaction = {
  ...empty,
  header: header({ transactionId: CR_ID, storeId: '2311', registerId: '0002', operatorId: '23115', openedAt: '2026-12-01T10:36:05', completedAt: '2026-12-01T10:40:44', receiptNumber: '2311-0002-077391', shiftId: 'SH-2311-0002-20261201', isReturn: true, originalTransactionId: C_ID, isDeductibleApplicable: true, isPromotionApplicable: false, documentTypeId: 'ZPRE', receiptProfileId: 'SIMPLIFIED_CREDIT_NOTE', customerId: '1098765432', loyaltyMobile: '0567788123', loyaltyId: '9100087712', loyaltyTier: 'SILVER' }, CR_PRICED, CR_TENDERS),
  lines: CR_PRICED.lines,
  conditions: CR_PRICED.conditions,
  tenders: CR_TENDERS,
  insurance: { ...C_INS, actionType: 'RETURN' },
  deductibleGroups: CR_PRICED.groups,
  picks: C_PICKS.map((p) => ({ ...p, rsdState: p.rsdState ? 'RETURNED_TO_STOCK' : null })),
  receipt: receipt('2311', 'CRN2311-2026-077391', 311402, '2026-12-01T10:40:44', 'Dr. Mona Al-Harbi', CR_PRICED.totals.grandTotal, CR_PRICED.totals.taxValue),
  returnLineLinks: CR_PRICED.lines.map((l) => ({ returnTransactionId: CR_ID, returnLineNumber: l.lineNumber, originalTransactionId: C_ID, originalLineNumber: l.lineNumber, quantity: l.quantity, amount: l.grandTotal })),
  returnTenderLinks: [{ returnTransactionId: CR_ID, returnTenderNumber: 1, originalTransactionId: C_ID, originalTenderNumber: 1, amount: CR_PRICED.totals.patientPays }],
  refundReservations: CR_PRICED.lines.map((l) => ({ reservationId: ulidAt('2026-12-01T10:37:00', `CR-${l.lineNumber}`), returnTransactionId: CR_ID, originalTransactionId: C_ID, originalLineNumber: l.lineNumber, quantity: l.quantity, reservedAt: `2026-12-01T10:37:0${l.lineNumber}`, releasedAt: '2026-12-01T10:40:44', state: 'CONSUMED' as const })),
  audit: auditTrail(CR_ID, '2026-12-01', '0002', [
    ['10:36:05', 'TRX_OPEN', '23115', { details: 'Insurance return' }],
    ['10:36:12', 'RETURN_LOOKUP', '23115', { details: 'By authorization 230045871 → 2311-0002-077154' }],
    ['10:37:01', 'RETURN_ALL_LINES', '23115', { reasonCode: 'RX_CHANGED', details: 'Prescriber changed therapy (letter scanned)' }],
    ['10:37:40', 'GS1_RETURN_SCAN', '23115', { details: '5 serials + batch 25B047 verified against the sale' }],
    ['10:39:55', 'SUPERVISOR_OVERRIDE', '23115', { supervisorId: 'S-23110', reasonCode: 'INS_FULL_RETURN', details: 'Full insurance return after 2 days approved' }],
    ['10:40:31', 'TENDER_ADD', '23115', { afterValue: `MADA refund ${CR_PRICED.totals.patientPays.toFixed(2)}` }],
    ['10:40:36', 'TENDER_AUTH', '23115', { details: 'Geidea refund · auth 640118' }],
    ['10:40:44', 'TRX_COMPLETE', '23115', { afterValue: `-${CR_PRICED.totals.grandTotal.toFixed(2)} SAR` }],
    ['10:40:45', 'RECEIPT_PRINT', '23115', { details: 'Credit note CRN2311-2026-077391' }],
  ]),
  integrations: [
    attempt('2311-0002-077391', 'GEIDEA', 'REFUND', '2026-12-01T10:40:32', 'SUCCEEDED', { finishedAt: '2026-12-01T10:40:36' }),
    attempt('2311-0002-077391', 'RSD', 'RETURN', '2026-12-01T10:40:45', 'SUCCEEDED', { message: '5 serials returned to stock' }),
    attempt('2311-0002-077391', 'ZATCA', 'REPORT_CREDIT_NOTE', '2026-12-01T10:45:00', 'SUCCEEDED'),
  ],
  syncInbox: inbox(CR_ID, '2026-12-01T10:40:44', 7, [...ENTITIES, 'PosReturnLineLink', 'PosRefundReservation']),
  outside: outside('2311', {
    shift: { shiftId: 'SH-2311-0002-20261201', businessDay: '2026-12-01', status: 'CLOSED', openedAt: '2026-12-01T08:02:11', closedAt: '2026-12-01T16:05:30', operatorId: '23115' },
    shadow: { trxNumber: '2311-0002-077391', storeCode: '2311', isNewPos: true, trxStatus: 0, writtenAt: '2026-12-01T10:40:52' },
    sap: { idocNumber: '0000000412255317', status: '53', statusText: 'Application document posted', billingNumber: '9012344061', billingDate: '2026-12-01', postedAt: '2026-12-01T11:12:09' },
    nphies: C.outside.nphies,
  }),
}

// ═════════════════════════════════════════════════════════════════════════════
// F — call-center pickup invoice, manual-auth override, VOIDED; the OMS cancel callback keeps failing
// ═════════════════════════════════════════════════════════════════════════════
const F_OPEN = '2026-12-04T09:31:14'
const F_ID = ulidAt(F_OPEN, 'F')
const F_PRICED = price(F_ID, [
  { material: '10042211', group: 'RX-GI', matType: 'ZFAR', desc: 'Nexium 40 mg 14 Tablets', descAr: 'نيكسيوم ٤٠ ملغ ١٤ قرص', barcode: '6281100043219', qty: 2, unit: 62.3, vat: 0, category: 'Prescription', gs1: true, pickable: true },
  { material: '10042250', group: 'SUPP-OMEGA', desc: "Nature's Bounty Fish Oil 1000 mg 100 Softgels", descAr: 'نيتشرز باونتي زيت السمك ١٠٠٠ ملغ ١٠٠ كبسولة', barcode: '074312152306', qty: 1, unit: 54, vat: 15, category: 'Supplements', promo: { amount: 8.1, number: '5001777', name: 'Supplements 15% (offline rule)' }, pickable: true },
], { refs: { voided: true } })
const F_TENDERS = [
  tender(1, 'MADA', F_PRICED.totals.grandTotal, '2026-12-04T09:44:02', {
    ...mada('60012082', '', 'M00417', '1180'), entryMode: 'MANUAL', responseCode: null, retrievalReferenceNumber: null,
    isOverride: true, overrideActorId: 'S-12080', overrideReason: 'TERMINAL_OFFLINE — manual voice authorization M00417', overrideStatus: 'APPROVED',
    offlinePaymentAttemptId: ulidAt('2026-12-04T09:43:20', 'F-offline'), settlementState: 'REVERSED', tenderControl: 'V',
  }),
]
const F: PosTransaction = {
  ...empty,
  header: {
    ...header({ transactionId: F_ID, storeId: '1208', registerId: '0002', operatorId: '12084', openedAt: F_OPEN, receiptNumber: '1208-0002-061209', shiftId: 'SH-1208-0002-20261204', origin: 'CALLCENTER', submissionReference: 'CCS-20261204-000087', ...LOYALTY, customerId: '9100023456', ruleOfflineMode: true, rulePaidCartVersion: 3, ruleCartVersion: 4, ruleSessionClosed: false, pickDocumentNumber: 'PK-8007019876', pickDocumentRevision: 1, pickEnforcement: 'WARN' }, F_PRICED, F_TENDERS),
    status: 'VOIDED',
    completedAt: '2026-12-04T09:48:37',
    transactionControl: 'VOID',
    totalApplied: 0,
  },
  lines: F_PRICED.lines,
  conditions: F_PRICED.conditions,
  tenders: F_TENDERS,
  order: { orderNo: '1005569911', orderDate: '2026-12-04T08:55:02', deliveryNo: '8007019876', deliveryDocumentType: 'ZDLV', deliveryType: 'PICKUP', refDocumentType: 'ORDER', refDocumentSource: 'CALLCENTER' },
  picks: [{ lineNumber: 1, pickIndex: 1, kind: 'GS1', gtin: '06281100043219', serialNumber: 'NX4K0021187', batch: 'NX24-118', expiry: '2027-07-31', quantity: 1, rsdState: 'NOT_DISPENSED' }],
  receipt: null,
  audit: auditTrail(F_ID, '2026-12-04', '0002', [
    ['09:31:14', 'TRX_OPEN', '12084', { details: 'Pickup of call-center order CCS-20261204-000087' }],
    ['09:31:20', 'SUBMISSION_BIND', '12084', { afterValue: 'CCS-20261204-000087 · delivery 8007019876' }],
    ['09:31:22', 'RULES_OFFLINE', '12084', { success: false, details: 'Promotion engine unreachable — offline rule mode (cart v4, paid v3)' }],
    ['09:32:05', 'LINE_ADD', '12084', { lineNumber: 1, details: 'GS1 scan NX4K0021187 (1 of 2 — second pack not found)' }],
    ['09:32:40', 'LINE_ADD', '12084', { lineNumber: 2, details: 'Scan 074312152306' }],
    ['09:32:40', 'PROMOTION_APPLIED', '12084', { lineNumber: 2, afterValue: '-8.10', details: 'Promotion 5001777 (offline copy)' }],
    ['09:43:15', 'TENDER_DECLINED', '12084', { success: false, details: 'Geidea 60012082 offline — no response in 60 s' }],
    ['09:43:58', 'SUPERVISOR_OVERRIDE', '12084', { supervisorId: 'S-12080', reasonCode: 'TERMINAL_OFFLINE', details: 'Manual voice auth M00417 accepted' }],
    ['09:44:02', 'TENDER_ADD', '12084', { afterValue: `MADA ${F_PRICED.totals.grandTotal.toFixed(2)} (manual)` }],
    ['09:46:50', 'CUSTOMER_REFUSED', '12084', { reasonCode: 'WRONG_STRENGTH', details: 'Customer expected Nexium 20 mg' }],
    ['09:47:31', 'VOID_REQUEST', '12084', { reasonCode: 'WRONG_STRENGTH' }],
    ['09:48:02', 'SUPERVISOR_OVERRIDE', '12084', { supervisorId: 'S-12080', reasonCode: 'VOID_AFTER_TENDER', otpMobile: '05xxxx0812', details: 'Void after tender — supervisor OTP verified' }],
    ['09:48:20', 'TENDER_REVERSE', '12084', { beforeValue: `MADA ${F_PRICED.totals.grandTotal.toFixed(2)}`, afterValue: 'REVERSED', details: 'Reversal queued to Geidea' }],
    ['09:48:36', 'LINE_VOID', '12084', { lineNumber: 1, supervisorId: 'S-12080' }],
    ['09:48:36', 'LINE_VOID', '12084', { lineNumber: 2, supervisorId: 'S-12080' }],
    ['09:48:37', 'TRX_VOID', '12084', { supervisorId: 'S-12080', reasonCode: 'WRONG_STRENGTH', beforeValue: 'OPEN', afterValue: 'VOIDED' }],
  ]),
  integrations: [
    attempt('1208-0002-061209', 'GEIDEA', 'PURCHASE', '2026-12-04T09:42:15', 'FAILED', { finishedAt: '2026-12-04T09:43:15', errorCode: 'TERMINAL_TIMEOUT', message: 'No response from terminal 60012082 in 60 s' }),
    attempt('1208-0002-061209', 'GEIDEA', 'REVERSAL', '2026-12-04T09:48:21', 'FAILED', { finishedAt: '2026-12-04T09:48:51', httpStatus: 504, errorCode: 'GATEWAY_TIMEOUT', message: 'Reversal of M00417 — gateway timeout' }),
    attempt('1208-0002-061209', 'GEIDEA', 'REVERSAL', '2026-12-04T09:53:21', 'SUCCEEDED', { attemptNo: 2, finishedAt: '2026-12-04T09:53:24', message: 'Reversed' }),
    attempt('CCS-20261204-000087', 'OMS', 'SUBMISSION_CANCEL', '2026-12-04T09:48:38', 'FAILED', { finishedAt: '2026-12-04T09:48:39', httpStatus: 409, errorCode: 'OMS-DLV-0412', message: 'Delivery 8007019876 is PICKED — cancel refused' }),
    attempt('CCS-20261204-000087', 'OMS', 'SUBMISSION_CANCEL', '2026-12-04T09:58:38', 'FAILED', { attemptNo: 2, finishedAt: '2026-12-04T09:58:39', httpStatus: 409, errorCode: 'OMS-DLV-0412', message: 'Delivery 8007019876 is PICKED — cancel refused' }),
    attempt('CCS-20261204-000087', 'OMS', 'SUBMISSION_CANCEL', '2026-12-04T10:28:38', 'FAILED', { attemptNo: 3, finishedAt: '2026-12-04T10:28:39', httpStatus: 409, errorCode: 'OMS-DLV-0412', message: 'Delivery 8007019876 is PICKED — cancel refused · gave up after 3' }),
    attempt('1208-0002-061209', 'SMS', 'ORDER_CANCELLED', '2026-12-04T09:48:40', 'SUCCEEDED', { message: 'Customer told: order cancelled, card reversed' }),
  ],
  syncInbox: inbox(F_ID, '2026-12-04T09:48:37', 4, ENTITIES.filter((e) => e !== 'PosReceipt'), 'PosTransactionTender').map((r) =>
    r.entityType === 'PosTransactionTender' ? { ...r, version: 2 } : r,
  ),
  outside: outside('1208', {
    shift: { shiftId: 'SH-1208-0002-20261204', businessDay: '2026-12-04', status: 'OPEN', openedAt: '2026-12-04T08:01:00', closedAt: null, operatorId: '12084' },
    callCenter: { submissionReference: 'CCS-20261204-000087', agent: 'cc.agent.rana (Rana A.)', channel: 'PHONE · 920033xxx', submittedAt: '2026-12-04T08:55:02' },
  }),
}

// ═════════════════════════════════════════════════════════════════════════════
// G — suspended basket; H — open at the till right now
// ═════════════════════════════════════════════════════════════════════════════
const G_OPEN = '2026-12-04T13:05:40'
const G_ID = ulidAt(G_OPEN, 'G')
const G_PRICED = price(G_ID, [
  { material: '10031415', group: 'OTC-COLD', desc: 'Otrivin Adult Nasal Spray 10 ml', descAr: 'أوتريفين بخاخ أنف للكبار ١٠ مل', barcode: '7612076352418', qty: 1, unit: 16.5, vat: 0, category: 'OTC medicine' },
  { material: '10055501', group: 'DERMO-SUN', desc: 'La Roche-Posay Anthelios SPF50+ 50 ml', descAr: 'لاروش بوزيه أنثيليوس ٥٠+ ٥٠ مل', barcode: '3337875546430', qty: 1, unit: 98, vat: 15, category: 'Dermocosmetics' },
])
const G: PosTransaction = {
  ...empty,
  header: { ...header({ transactionId: G_ID, storeId: '1208', registerId: '0001', operatorId: '12085', openedAt: G_OPEN, receiptNumber: '1208-0001-033870', shiftId: 'SH-1208-0001-20261204', loyaltyMobile: '0509876543', loyaltyId: '9100110071', loyaltyTier: 'BASIC', loyaltyUnverified: true, promotionsSuppressed: true, ruleSessionClosed: false }, G_PRICED, []), status: 'SUSPENDED', suspendedAt: '2026-12-04T13:09:02' },
  lines: G_PRICED.lines,
  conditions: G_PRICED.conditions,
  tenders: [],
  receipt: null,
  audit: auditTrail(G_ID, '2026-12-04', '0001', [
    ['13:05:40', 'TRX_OPEN', '12085'],
    ['13:05:52', 'LOYALTY_ATTACH', '12085', { afterValue: '9100110071 · BASIC', details: 'By mobile — customer did not receive OTP' }],
    ['13:06:31', 'OTP_SENT', '12085', { otpMobile: '05xxxx6543', success: false, details: 'SMS provider timeout' }],
    ['13:06:58', 'LOYALTY_UNVERIFIED', '12085', { details: 'Kept unverified: earns, cannot burn' }],
    ['13:07:20', 'LINE_ADD', '12085', { lineNumber: 1 }],
    ['13:07:41', 'LINE_ADD', '12085', { lineNumber: 2 }],
    ['13:08:10', 'PROMOTIONS_SUPPRESS', '12085', { supervisorId: 'S-12080', reasonCode: 'STAFF_PURCHASE', details: 'Staff purchase — staff discount applied at pay time' }],
    ['13:09:02', 'TRX_SUSPEND', '12085', { details: 'Customer went to bring staff ID' }],
  ]),
  syncInbox: inbox(G_ID, '2026-12-04T13:09:02', 2, ['PosTransactionHeader', 'PosTransactionLine', 'PosAuditEvent']),
  outside: outside('1208', { shift: { shiftId: 'SH-1208-0001-20261204', businessDay: '2026-12-04', status: 'OPEN', openedAt: '2026-12-04T07:59:30', closedAt: null, operatorId: '12085' } }),
}
const H_OPEN = '2026-12-04T13:41:09'
const H_ID = ulidAt(H_OPEN, 'H')
const H_PRICED = price(H_ID, [
  { material: '10066002', group: 'OTC-ANALG', desc: 'Adol 500 mg 24 Caplets', descAr: 'أدول ٥٠٠ ملغ ٢٤ قرص', barcode: '6281100010013', qty: 1, unit: 7.9, vat: 0, category: 'OTC medicine' },
])
const H: PosTransaction = {
  ...empty,
  header: { ...header({ transactionId: H_ID, storeId: '2311', registerId: '0001', operatorId: '23115', openedAt: H_OPEN, receiptNumber: '2311-0001-052201', shiftId: 'SH-2311-0001-20261204', claimedByRegister: '0001', claimedByOperator: '23115', claimedAt: H_OPEN, claimExpiresAt: '2026-12-04T13:56:09', ruleSessionClosed: false }, H_PRICED, []), status: 'OPEN' },
  lines: H_PRICED.lines,
  conditions: H_PRICED.conditions,
  tenders: [],
  receipt: null,
  audit: auditTrail(H_ID, '2026-12-04', '0001', [['13:41:09', 'TRX_OPEN', '23115'], ['13:41:20', 'LINE_ADD', '23115', { lineNumber: 1 }]]),
  syncInbox: inbox(H_ID, '2026-12-04T13:41:20', 2, ['PosTransactionHeader', 'PosTransactionLine']),
  outside: outside('2311', { shift: { shiftId: 'SH-2311-0001-20261204', businessDay: '2026-12-04', status: 'OPEN', openedAt: '2026-12-04T08:00:12', closedAt: null, operatorId: '23115' } }),
}

// ── Index ────────────────────────────────────────────────────────────────────
export const TRANSACTIONS: PosTransaction[] = [A, B, C, CR, D, EXR, EXS, F, G, H]
export const byId = (id: string) => TRANSACTIONS.find((t) => t.header.transactionId === id)

/** The switcher's scenarios: each opens one transaction. */
export const SCENARIOS = [
  { key: 'a', id: A_ID, label: 'a · Sale: promo + BBY + coupon, cash & mada', proves: 'Conditions explain each price; supervised discount in audit; reprinted once; GS1 picks.' },
  { key: 'b', id: B_ID, label: 'b · Delivery-billed sale, partly returned', proves: 'Hybris order → delivery 8007012345 → billing queue; two returns + an exchange hang off it.' },
  { key: 'c', id: C_ID, label: 'c · Insurance (Tawuniya / Nphies), fully returned', proves: 'Patient vs payer share, deductible cap, RSD retry; Ready to undispense.' },
  { key: 'd', id: D_ID, label: 'd · Return of the delivery sale', proves: 'Opens showing its original; refund routed to the online tender; reservations incl. a released one.' },
  { key: 'e', id: EXR_ID, label: 'e · Exchange pair (return leg ⇄ sale leg)', proves: 'Exchange credit carried across legs; the difference paid by mada.' },
  { key: 'f', id: F_ID, label: 'f · Voided call-center pickup', proves: 'Manual-auth override, void after tender with supervisor OTP, OMS cancel callback failing.' },
] as const

/* Ticket 1013 vitest fixtures: what the BackOffice doors (4696 / 4697) are expected to SERVE for the prototype's
 * transactions, built against the spec 4695 contract before the doors exist. This is the fixture side of the wire: the
 * screen reads it through `../wire` exactly as it would read the real answer.
 *
 * Reconciled with the doors as built (BackOffice 4696-4699, spec 4695 review): each section below maps the prototype's
 * transaction (`./model`) onto the names and the rules the door's answer classes serialise, so the fixture answers what
 * the real door answers — and nothing the mirror never holds.
 */
import { TRANSACTIONS, byId, storeName, OPERATORS } from './transactions'
import type { PosHeader, PosTransaction } from './model'
import { connectedOf } from './connected'

const KIND = (h: Pick<PosHeader, 'exchangeGroupId' | 'isReturn'>) => (h.exchangeGroupId ? (h.isReturn ? 'ExchangeReturn' : 'ExchangeSale') : h.isReturn ? 'Return' : 'Sale')
const STATE: Record<string, string> = { COMPLETED: 'Invoiced', OPEN: 'OpenAtStore', SUSPENDED: 'OpenAtStore', VOIDED: 'Voided' }
const ORIGIN: Record<string, string> = { STORE: 'WalkIn', HYBRIS: 'Delivery', CALLCENTER: 'CallCenter' }

/** `NphiesInvoiceReturnRule`, as the fixtures need it: item by item over every completed return's line links. */
function returnedOf(t: PosTransaction): string {
  if (t.header.isReturn) return 'Not'
  const backs = TRANSACTIONS.filter((r) => r.header.originalTransactionId === t.header.transactionId && r.header.status === 'COMPLETED').flatMap((r) => r.returnLineLinks)
  const back = (n: number) => backs.filter((k) => k.originalLineNumber === n).reduce((a, k) => a + k.quantity, 0)
  const total = backs.reduce((a, k) => a + k.quantity, 0)
  if (total === 0) return 'Not'
  return t.lines.every((l) => back(l.lineNumber) >= l.quantity) ? 'Fully' : 'Partly'
}

const itemCount = (t: PosTransaction) => t.lines.filter((l) => l.lineType === 'ITEM' && !l.isVoided).reduce((a, l) => a + l.quantity, 0)

/** Every non-training return (or exchange return leg) against a sale, oldest first (4698 lists a voided or open one too). */
const returnsAgainst = (id: string) =>
  TRANSACTIONS.filter((r) => r.header.originalTransactionId === id && !r.header.isTraining).sort((x, y) => (x.header.completedAt ?? '').localeCompare(y.header.completedAt ?? ''))

/** Only a COMPLETED return counts toward what came back (4649's rule). */
const counts = (r: PosTransaction) => r.header.status === 'COMPLETED'

/** A line the refund rules count: an item line (`ITEM`, or blank), not voided (PosSaleReturnsReader's filter). */
const isItemLine = (l: PosTransaction['lines'][number]) => (l.lineType === 'ITEM' || !l.lineType) && !l.isVoided

/** Another transaction, as a section names it. */
const trxRef = (t: PosTransaction) => ({
  transactionId: t.header.transactionId,
  receiptNumber: t.header.receiptNumber,
  storeId: t.header.storeId,
  completedAt: t.header.completedAt,
  grandTotal: t.header.grandTotal,
  kind: KIND(t.header),
  state: STATE[t.header.status] ?? t.header.status,
  status: t.header.status,
})

const lineLinks = (r: PosTransaction, original: PosTransaction | undefined) =>
  r.returnLineLinks.map((k) => ({
    returnLineNumber: k.returnLineNumber,
    originalLineNumber: k.originalLineNumber,
    quantity: k.quantity,
    amount: k.amount,
    description: original?.lines.find((l) => l.lineNumber === k.originalLineNumber)?.description ?? '',
  }))

const tenderLinks = (r: PosTransaction) =>
  r.returnTenderLinks.map((k) => {
    const x = r.tenders.find((t) => t.tenderNumber === k.returnTenderNumber)
    return { returnTenderNumber: k.returnTenderNumber, originalTenderNumber: k.originalTenderNumber, amount: k.amount, tenderType: x?.tenderType ?? '', settlementState: x?.settlementState ?? '' }
  })

const r3 = (x: number) => Math.round(x * 1000) / 1000

/** Per item line of a sale: sold, returned over every completed return, left to refund, and the money given back and left. */
function leftToRefund(sale: PosTransaction) {
  const links = returnsAgainst(sale.header.transactionId).filter(counts).flatMap((r) => r.returnLineLinks)
  return sale.lines.filter(isItemLine).map((l) => {
    const back = links.filter((k) => k.originalLineNumber === l.lineNumber)
    const returned = back.reduce((a, k) => a + Math.abs(k.quantity), 0)
    const amountReturned = r3(back.reduce((a, k) => a + Math.abs(k.amount), 0))
    return {
      lineNumber: l.lineNumber,
      materialNumber: l.materialNumber,
      description: l.description,
      sold: Math.abs(l.quantity),
      returned,
      left: Math.max(0, Math.abs(l.quantity) - returned),
      amountReturned,
      amountLeft: Math.max(0, r3(Math.abs(l.grandTotal) - amountReturned)),
    }
  })
}

/** 4698's reservations: the OPEN ones (never released) against the sale, as `HELD`, with their money and who reserved it. */
function reservationsOf(sale: PosTransaction | undefined) {
  if (!sale) return []
  return returnsAgainst(sale.header.transactionId)
    .flatMap((r) => r.refundReservations.map((x) => ({ x, by: r.header.operatorId })))
    .filter(({ x }) => x.releasedAt === null)
    .map(({ x, by }) => {
      const line = sale.lines.find((l) => l.lineNumber === x.originalLineNumber)
      const each = line && line.quantity ? Math.abs(line.grandTotal / line.quantity) : 0
      return { reservationId: x.reservationId, originalTransactionId: x.originalTransactionId, amount: r3(each * x.quantity), reservedBy: by, reservedAt: x.reservedAt, state: 'HELD' }
    })
}

/** Door 4698's `returns` section. */
function returnsSection(t: PosTransaction) {
  const h = t.header
  if (h.isReturn) {
    const original = h.originalTransactionId ? byId(h.originalTransactionId) : undefined
    return {
      saleTransactionId: original?.header.transactionId ?? h.originalTransactionId ?? '',
      original: original ? trxRef(original) : null,
      returns: [],
      lineLinks: lineLinks(t, original),
      tenderLinks: tenderLinks(t),
      conditionLinks: [],
      leftToRefund: original ? leftToRefund(original) : [],
      reservations: reservationsOf(original),
    }
  }
  const rets = returnsAgainst(h.transactionId)
  return {
    saleTransactionId: h.transactionId,
    original: null,
    returns: rets.map((r) => ({
      ...trxRef(r),
      registerId: r.header.registerId,
      operatorId: r.header.operatorId,
      operatorName: OPERATORS[r.header.operatorId] ?? r.header.operatorId,
      counts: counts(r),
      lines: lineLinks(r, t),
      tenders: tenderLinks(r),
      conditions: [],
    })),
    lineLinks: [],
    tenderLinks: [],
    conditionLinks: [],
    leftToRefund: leftToRefund(t),
    reservations: reservationsOf(t),
  }
}

/** Door 4698's `exchange` section: the other leg, or null. */
function exchangeSection(t: PosTransaction) {
  const h = t.header
  if (!h.exchangeGroupId) return null
  const pair = h.exchangePairTransactionId ? byId(h.exchangePairTransactionId) : undefined
  return { groupId: h.exchangeGroupId, pair: pair ? trxRef(pair) : null, matchedBy: pair ? 'pair' : '' }
}

/** Door 4698's `integrations`: `PosIntegrationAttempt` where `TransactionReference` = the TransactionId, the receipt number
 *  or the header's `SubmissionReference` (the OMS call-center callbacks); the recall registry; and the sync inbox. An
 *  attempt is one `IntegrationType` (the prototype's integration and operation, joined), its `Status` and `FailureReason`. */
function integrationsSection(t: PosTransaction) {
  const h = t.header
  const ruleOf = (ref: string) =>
    ref === h.transactionId ? 'transactionId' : ref === h.receiptNumber ? 'receipt' : h.submissionReference && ref === h.submissionReference ? 'submissionReference' : null
  return {
    attempts: t.integrations.flatMap((a) => {
      const matchedBy = ruleOf(a.transactionReference)
      if (!matchedBy) return []
      const failure = [a.errorCode, a.httpStatus !== null ? `HTTP ${a.httpStatus}` : null, a.message].filter(Boolean).join(' · ')
      return [
        {
          attemptId: a.attemptId,
          transactionReference: a.transactionReference,
          integration: `${a.integration}_${a.operation}`,
          storeCode: h.storeId,
          operatorId: h.operatorId,
          startedAt: a.startedAt,
          finishedAt: a.finishedAt,
          outcome: a.outcome,
          message: failure || null,
          shippedAt: a.finishedAt,
          matchedBy,
        },
      ]
    }),
    recalls: t.recalls.map((r) => ({
      recallId: r.recallId,
      recalledAt: r.recalledAt,
      requestingStore: h.storeId,
      channel: 'POS',
      requestingUser: r.operatorId,
      operatorId: r.operatorId,
      operatorName: OPERATORS[r.operatorId] ?? r.operatorId,
      matchedBy: 'transactionId',
    })),
    syncInbox: t.syncInbox.map((r, i) => ({
      inboxId: `${r.entityId}-${i + 1}`,
      storeId: h.storeId,
      entityType: r.entityType,
      entityId: r.entityId,
      action: 'UPSERT',
      stampedAt: r.stampedAt,
      receivedAt: r.receivedAt,
      appliedAt: r.status === 'APPLIED' ? r.appliedAt : null,
      status: r.status === 'DEFERRED' ? 'PENDING' : r.status,
      attemptsCount: r.status === 'APPLIED' ? 1 : 0,
      errorMessage: null,
      matchedBy: 'entityId',
    })),
  }
}

/** 4698's picks: the GS1 lot a pack carries (AI 10) apart from the SAP batch the unit was booked against. */
const pickOf = (p: PosTransaction['picks'][number]) => ({
  pickIndex: p.pickIndex,
  kind: p.kind,
  gtin: p.gtin,
  serialNumber: p.serialNumber,
  lot: p.kind === 'BATCH' ? null : p.batch,
  batch: p.kind === 'BATCH' ? p.batch : null,
  expiry: p.expiry,
  quantity: p.quantity,
  rsdState: p.rsdState,
})

/** The mirror stores a discount NEGATIVE (spec 4695 walk: promotionDiscount -8.95); the fixture's story keeps it positive. */
const minus = (x: number) => (x ? -Math.abs(x) : 0)
const deductions = (x: { salesDiscount: number; promotionDiscount: number; promotionCouponDiscount: number }) => ({
  salesDiscount: minus(x.salesDiscount),
  promotionDiscount: minus(x.promotionDiscount),
  promotionCouponDiscount: minus(x.promotionCouponDiscount),
})

/** 4698's rule units: what the unit cost, its discount, what was paid. The mirror holds no rule id or role per unit. */
const ruleUnitOf = (t: PosTransaction) => (u: PosTransaction['ruleUnits'][number]) => {
  const line = t.lines.find((l) => l.lineNumber === u.lineNumber)
  const net = line ? line.unitPrice : 0
  return { unitIndex: u.unitIndex, net, discount: u.discount, paid: r3(net - u.discount) }
}

/** 4698's claim, under the mirror's names: the payer's code only, no prescriber or facility. */
function insuranceOf(t: PosTransaction) {
  const i = t.insurance
  if (!i) return null
  return {
    payerCode: i.payerCode,
    actionType: i.actionType,
    insuranceType: i.insuranceType,
    referenceNumber: i.referenceNumber,
    authorizationId: i.authorizationId,
    approvedAt: i.approvedAt,
    patientId: i.patientId,
    patientName: i.patientName,
    memberCardNumber: i.memberCardNumber,
    eligibilityReference: i.eligibilityReference,
    policyNumber: i.policyNumber,
    policyName: '',
    policyHolder: '',
    policyClass: i.policyClass,
    diagnosis: t.lines.find((l) => l.diagnosis)?.diagnosis ?? '',
  }
}

/** 4698's reprints: one per `RECEIPT_REPRINT` event, its copy number from the event's `ReprintCount=N`, else its order. */
const reprintsOf = (t: PosTransaction) =>
  t.audit
    .filter((e) => e.action === 'RECEIPT_REPRINT')
    .map((e, i) => ({
      copyNumber: Number(/ReprintCount\s*=\s*(\d+)/.exec(e.details ?? '')?.[1] ?? i + 1),
      at: e.timestamp,
      eventId: e.eventId,
      operatorId: e.operatorId,
      operatorName: OPERATORS[e.operatorId] ?? e.operatorId,
      registerId: e.registerId,
      reasonCode: e.reasonCode,
      details: e.details,
    }))

/** `GET PosTransactionConsole/{id}/Raw` (`:06`): every mirror row behind the transaction, table by table, as stored. */
export function rawAnswer(t: PosTransaction) {
  const rows = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : [])
  const tables: [string, unknown][] = [
    ['PosTransactionHeader', t.header],
    ['PosTransactionLine', t.lines],
    ['PosTransactionCondition', t.conditions],
    ['PosTransactionTender', t.tenders],
    ['PosTransactionCoupon', t.coupons],
    ['PosTransactionInsurance', t.insurance],
    ['PosTransactionDeductibleGroup', t.deductibleGroups],
    ['PosTransactionPick', t.picks],
    ['PosTransactionRuleUnit', t.ruleUnits],
    ['PosTransactionOrder', t.order],
    ['PosReceipt', t.receipt],
    ['PosAuditEvent', t.audit],
    ['PosIntegrationAttempt', t.integrations],
    ['PosRecallRegistry', t.recalls],
    ['PosSyncInbox', t.syncInbox],
    ['PosReturnLineLink', t.returnLineLinks],
    ['PosReturnTenderLink', t.returnTenderLinks],
    ['PosRefundReservation', t.refundReservations],
  ]
  return { tables: tables.map(([table, v]) => ({ table, rows: rows(v) })) }
}

/** One search row, as `GET PosTransactionConsole?q=` serves it. */
export function searchRow(t: PosTransaction) {
  const h = t.header
  return {
    transactionId: h.transactionId,
    storeId: h.storeId,
    receiptNumber: h.receiptNumber,
    openedAt: h.openedAt,
    completedAt: h.completedAt,
    kind: KIND(h),
    state: STATE[h.status] ?? h.status,
    mobile: h.loyaltyMobile,
    origin: ORIGIN[h.origin] ?? h.origin,
    itemCount: itemCount(t),
    grandTotal: h.grandTotal,
    returned: returnedOf(t),
    insured: t.insurance !== null,
    currency: h.currency,
  }
}

/** The search answer for some transactions. */
export function searchAnswer(ts: PosTransaction[], matchedAs: string[], truncated = false) {
  return { matchedAs, truncated, rows: ts.map(searchRow) }
}

/** The console answer, as `GET PosTransactionConsole/{transactionId}` serves it: header, lines (each with its
 *  conditions), every condition (line 0 included) and the tenders; 1015: and its connected documents (`unavailable` names
 *  the sources 4699 answers as unreadable). */
export function consoleAnswer(t: PosTransaction, unavailable: string[] = []) {
  // The mirror's header has no suspended stamp.
  const { suspendedAt: _suspendedAt, ...h } = t.header
  return {
    header: {
      ...h,
      ...deductions(h),
      status: h.status,
      kind: KIND(h),
      state: STATE[h.status] ?? h.status,
      origin: ORIGIN[h.origin] ?? h.origin,
      storeName: storeName(h.storeId),
      operatorName: OPERATORS[h.operatorId] ?? h.operatorId,
      // From PosReceipt, on the header (spec 4695: "the ZATCA invoice and sequential number, and the QR, from PosReceipt").
      invoiceNumber: t.receipt?.invoiceNumber ?? null,
      sequentialNumber: t.receipt?.sequentialNumber ?? null,
      zatcaQrBase64: t.receipt?.zatcaQrBase64 ?? null,
      reprinted: t.receipt?.reprinted ?? false,
      reprintCount: t.receipt?.reprintCount ?? 0,
    },
    lines: t.lines.map((l) => {
      const returned = t.header.isReturn ? 0 : leftToRefund(t).find((r) => r.lineNumber === l.lineNumber)?.returned ?? 0
      return {
        ...l,
        ...deductions(l),
        returnedQuantity: returned,
        conditions: t.conditions.filter((c) => c.lineNumber === l.lineNumber),
        picks: t.picks.filter((p) => p.lineNumber === l.lineNumber).map(pickOf),
        ruleUnits: t.ruleUnits.filter((u) => u.lineNumber === l.lineNumber).map(ruleUnitOf(t)),
      }
    }),
    conditions: t.conditions,
    tenders: t.tenders,
    returns: returnsSection(t),
    exchange: exchangeSection(t),
    audit: [...t.audit]
      .sort((x, y) => x.sequenceNumber - y.sequenceNumber)
      .map((e) => ({ ...e, operatorName: OPERATORS[e.operatorId] ?? '', supervisorName: e.supervisorId ? (OPERATORS[e.supervisorId] ?? '') : '' })),
    reprints: reprintsOf(t),
    coupons: t.coupons.map((x) => ({
      couponNumber: x.couponNumber,
      couponCode: x.couponCode,
      materialNumber: t.lines.find((l) => l.lineNumber === x.lineNumber)?.materialNumber ?? '',
      serverTransactionId: '',
      isRedeemed: x.redeemState === 'REDEEMED',
      redeemState: x.redeemState,
      lineNumber: x.lineNumber,
      discount: minus(x.discount),
    })),
    insurance: insuranceOf(t),
    deductibleGroups: t.deductibleGroups.map(({ description: _description, ...g }) => g),
    receipt: t.receipt,
    integrations: integrationsSection(t),
    connected: connectedOf(t, unavailable),
  }
}

export const fixture = (key: 'A' | 'B' | 'C' | 'CR' | 'D' | 'EXR' | 'EXS' | 'F' | 'G' | 'H'): PosTransaction => {
  const order = ['A', 'B', 'C', 'CR', 'D', 'EXR', 'EXS', 'F', 'G', 'H']
  return TRANSACTIONS[order.indexOf(key)]
}

export { TRANSACTIONS, byId }
export { byDeliveryAnswer } from './connected'

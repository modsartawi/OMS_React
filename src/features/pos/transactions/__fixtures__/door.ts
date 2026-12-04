/* Ticket 1013 vitest fixtures: what the BackOffice doors (4696 / 4697) are expected to SERVE for the prototype's
 * transactions, built against the spec 4695 contract before the doors exist. This is the fixture side of the wire: the
 * screen reads it through `../wire` exactly as it would read the real answer.
 *
 * Where the spec names a field, its name is used; where it does not, the prototype's fixture naming is (every such
 * choice is listed in the ticket's contract notes, for the BackOffice side to reconcile).
 */
import { TRANSACTIONS, byId, storeName, OPERATORS } from './transactions'
import type { PosHeader, PosTransaction } from './model'
import { connectedOf } from './connected'

const KIND = (h: PosHeader) => (h.exchangeGroupId ? (h.isReturn ? 'ExchangeReturn' : 'ExchangeSale') : h.isReturn ? 'Return' : 'Sale')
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

/** Every completed return (or exchange return leg) against a sale, oldest first. */
const returnsAgainst = (id: string) =>
  TRANSACTIONS.filter((r) => r.header.originalTransactionId === id && r.header.status === 'COMPLETED').sort((x, y) => (x.header.completedAt ?? '').localeCompare(y.header.completedAt ?? ''))

/** Another transaction, as a section names it. */
const trxRef = (t: PosTransaction) => ({
  transactionId: t.header.transactionId,
  receiptNumber: t.header.receiptNumber,
  storeId: t.header.storeId,
  completedAt: t.header.completedAt,
  grandTotal: t.header.grandTotal,
  kind: KIND(t.header),
  state: STATE[t.header.status] ?? t.header.status,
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

/** Per line of a sale: sold, returned over every completed return, left to refund, and the money given back. */
function leftToRefund(sale: PosTransaction) {
  const links = returnsAgainst(sale.header.transactionId).flatMap((r) => r.returnLineLinks)
  return sale.lines.map((l) => {
    const back = links.filter((k) => k.originalLineNumber === l.lineNumber)
    const returned = back.reduce((a, k) => a + k.quantity, 0)
    return {
      lineNumber: l.lineNumber,
      description: l.description,
      sold: l.quantity,
      returned,
      left: l.quantity - returned,
      amountReturned: Math.round(back.reduce((a, k) => a + k.amount, 0) * 1000) / 1000,
    }
  })
}

/** Door 4698's `returns` section. */
function returnsSection(t: PosTransaction) {
  const h = t.header
  if (h.isReturn) {
    const original = h.originalTransactionId ? byId(h.originalTransactionId) : undefined
    return {
      original: original ? trxRef(original) : null,
      returns: [],
      lineLinks: lineLinks(t, original),
      tenderLinks: tenderLinks(t),
      leftToRefund: original ? leftToRefund(original) : [],
      reservations: t.refundReservations,
    }
  }
  const rets = returnsAgainst(h.transactionId)
  return {
    original: null,
    returns: rets.map((r) => ({
      ...trxRef(r),
      registerId: r.header.registerId,
      operatorId: r.header.operatorId,
      operatorName: OPERATORS[r.header.operatorId] ?? '',
      lines: lineLinks(r, t),
      tenders: tenderLinks(r),
    })),
    lineLinks: [],
    tenderLinks: [],
    leftToRefund: leftToRefund(t),
    reservations: rets.flatMap((r) => r.refundReservations),
  }
}

/** Door 4698's `exchange` section: the other leg, or null. */
function exchangeSection(t: PosTransaction) {
  const h = t.header
  if (!h.exchangeGroupId) return null
  const pair = h.exchangePairTransactionId ? byId(h.exchangePairTransactionId) : undefined
  return { groupId: h.exchangeGroupId, pair: pair ? trxRef(pair) : null }
}

/** Door 4698's `integrations`: `PosIntegrationAttempt` where `TransactionReference` = the TransactionId or the receipt
 *  number (any other reference is not this transaction's, by the spec's rule), the recall registry and the sync inbox. */
function integrationsSection(t: PosTransaction) {
  const h = t.header
  const ruleOf = (ref: string) => (ref === h.transactionId ? 'transactionId' : ref === h.receiptNumber ? 'receipt' : null)
  return {
    attempts: t.integrations.flatMap((a) => {
      const matchedBy = ruleOf(a.transactionReference)
      return matchedBy ? [{ ...a, matchedBy }] : []
    }),
    recalls: t.recalls.map((r) => ({ ...r, operatorName: OPERATORS[r.operatorId] ?? '', matchedBy: 'transactionId' })),
    syncInbox: t.syncInbox.map((r) => ({ ...r, matchedBy: 'entityId' })),
  }
}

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
  const h = t.header
  return {
    header: {
      ...h,
      status: h.status,
      kind: KIND(h),
      state: STATE[h.status] ?? h.status,
      origin: ORIGIN[h.origin] ?? h.origin,
      storeName: storeName(h.storeId),
      operatorName: OPERATORS[h.operatorId] ?? null,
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
        returnedQuantity: returned,
        conditions: t.conditions.filter((c) => c.lineNumber === l.lineNumber),
        picks: t.picks.filter((p) => p.lineNumber === l.lineNumber),
        ruleUnits: t.ruleUnits.filter((u) => u.lineNumber === l.lineNumber),
      }
    }),
    conditions: t.conditions,
    tenders: t.tenders,
    returns: returnsSection(t),
    exchange: exchangeSection(t),
    audit: [...t.audit]
      .sort((x, y) => x.sequenceNumber - y.sequenceNumber)
      .map((e) => ({ ...e, operatorName: OPERATORS[e.operatorId] ?? '', supervisorName: e.supervisorId ? (OPERATORS[e.supervisorId] ?? '') : '' })),
    reprints: t.audit
      .filter((e) => e.action === 'RECEIPT_REPRINT')
      .map((e, i) => ({ copyNumber: i + 1, at: e.timestamp, operatorId: e.operatorId, operatorName: OPERATORS[e.operatorId] ?? '', reasonCode: e.reasonCode, details: e.details })),
    coupons: t.coupons,
    insurance: t.insurance,
    deductibleGroups: t.deductibleGroups,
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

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
    lines: t.lines.map((l) => ({ ...l, conditions: t.conditions.filter((c) => c.lineNumber === l.lineNumber) })),
    conditions: t.conditions,
    tenders: t.tenders,
    connected: connectedOf(t, unavailable),
  }
}

export const fixture = (key: 'A' | 'B' | 'C' | 'CR' | 'D' | 'EXR' | 'EXS' | 'F' | 'G' | 'H'): PosTransaction => {
  const order = ['A', 'B', 'C', 'CR', 'D', 'EXR', 'EXS', 'F', 'G', 'H']
  return TRANSACTIONS[order.indexOf(key)]
}

export { TRANSACTIONS, byId }
export { byDeliveryAnswer } from './connected'

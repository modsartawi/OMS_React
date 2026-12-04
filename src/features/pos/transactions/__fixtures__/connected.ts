/* Ticket 1015 vitest fixtures: the `connected[]` the BackOffice console door (4699) is expected to SERVE for the
 * prototype's transactions, built against the spec 4695 contract before the door exists. Each document is
 * `{ kind, key, label, state, source, link }` (spec 4695 §Console, glossary "Connected document").
 *
 * Where the spec leaves a name open, the prototype's (`__prototype__/Connected.tsx`) is used, and each choice is listed in
 * the ticket's `## Comments` for BackOffice 4699 to reconcile:
 *  - `kind` codes: original | return | exchange | delivery | order | shadow | sap | billing | shift | insurance | nphies.
 *  - `key`: the document's own number (the other TransactionId, the delivery no, the IDoc number, ...).
 *  - `label`: one line of the server's own words about it (a receipt number, a delivery type, the IDoc status text).
 *  - `state`: the source's own code, raw (`Invoiced`, `53`, `CLOSED`, `READY_TO_UNDISPENSE`), '' when it has none, and
 *    `unavailable` when the source could not be read.
 *  - `link`: the one value the route takes (a TransactionId, a delivery no, the receipt number for the shadow trx and SAP,
 *    an authorization id), or null when the document has no screen (the shift) or could not be read.
 */
import { TRANSACTIONS, byId } from './transactions'
import type { PosHeader, PosTransaction } from './model'

const STATE: Record<string, string> = { COMPLETED: 'Invoiced', OPEN: 'OpenAtStore', SUSPENDED: 'OpenAtStore', VOIDED: 'Voided' }

export interface ConnectedFixture {
  kind: string
  key: string
  label: string
  state: string
  source: string
  link: string | null
}

const SOURCE: Record<string, string> = {
  original: 'PosTransactionHeader.OriginalTransactionId',
  return: 'PosReturnLineLink',
  exchange: 'PosTransactionHeader.ExchangePairTransactionId',
  delivery: 'PosTransactionOrder',
  order: 'PosTransactionOrder',
  shadow: 'RetailTrx',
  sap: 'IDocEntry / IDocDocument',
  billing: 'BillingProcessQueue',
  shift: 'PosShiftTransactionLink / PosShift',
  insurance: 'PosTransactionInsurance',
  nphies: 'InsuranceInvoiceFinish',
}

const trx = (kind: string, h: PosHeader): ConnectedFixture => ({
  kind,
  key: h.transactionId,
  label: h.receiptNumber,
  state: STATE[h.status] ?? h.status,
  source: SOURCE[kind],
  link: h.transactionId,
})

/** What 4699 serves for one transaction; `unavailable` names the sources to answer as unreadable. */
export function connectedOf(t: PosTransaction, unavailable: string[] = []): ConnectedFixture[] {
  const h = t.header
  const o = t.outside
  const docs: ConnectedFixture[] = []
  if (h.originalTransactionId) {
    const orig = byId(h.originalTransactionId)
    docs.push(orig ? trx('original', orig.header) : { kind: 'original', key: h.originalTransactionId, label: '', state: '', source: SOURCE.original, link: h.originalTransactionId })
  }
  for (const r of TRANSACTIONS.filter((x) => x.header.originalTransactionId === h.transactionId && x.header.isReturn)) docs.push(trx('return', r.header))
  if (h.exchangePairTransactionId) {
    const pair = byId(h.exchangePairTransactionId)
    if (pair) docs.push(trx('exchange', pair.header))
  }
  if (t.order) {
    docs.push({ kind: 'delivery', key: t.order.deliveryNo, label: t.order.deliveryType, state: '', source: SOURCE.delivery, link: t.order.deliveryNo })
    docs.push({ kind: 'order', key: t.order.orderNo, label: t.order.refDocumentSource, state: '', source: SOURCE.order, link: t.order.orderNo })
  }
  if (o.shadow) docs.push({ kind: 'shadow', key: o.shadow.trxNumber, label: `TrxStatus ${o.shadow.trxStatus}`, state: 'Written', source: SOURCE.shadow, link: o.shadow.trxNumber })
  if (o.sap)
    docs.push({
      kind: 'sap',
      key: o.sap.idocNumber.replace(/^0+/, ''),
      label: o.sap.billingNumber ? `${o.sap.statusText} · ${o.sap.billingNumber}` : o.sap.statusText,
      state: o.sap.status,
      source: SOURCE.sap,
      link: h.receiptNumber,
    })
  if (o.billing) docs.push({ kind: 'billing', key: o.billing.billingHeaderId, label: o.billing.refDocumentNo, state: o.billing.status, source: SOURCE.billing, link: o.billing.billingHeaderId })
  docs.push({ kind: 'shift', key: o.shift.shiftId, label: o.shift.businessDay, state: o.shift.status, source: SOURCE.shift, link: null })
  if (t.insurance) {
    const ins = t.insurance
    docs.push({ kind: 'insurance', key: ins.authorizationId, label: `${ins.payerCode} · ${ins.referenceNumber}`, state: '', source: SOURCE.insurance, link: ins.authorizationId })
    if (o.nphies) docs.push({ kind: 'nphies', key: ins.authorizationId, label: o.nphies.note, state: o.nphies.state, source: SOURCE.nphies, link: ins.authorizationId })
  }
  for (const kind of unavailable) {
    const gone: ConnectedFixture = { kind, key: '', label: '', state: 'unavailable', source: SOURCE[kind] ?? kind, link: null }
    const at = docs.findIndex((d) => d.kind === kind)
    if (at >= 0) docs[at] = gone
    else docs.push(gone)
  }
  return docs
}

/** One ByDelivery row, as `GET PosTransactionConsole/ByDelivery?deliveryNo=` serves it (spec 4695: store, receipt, kind, state). */
export function byDeliveryAnswer(deliveryNo: string) {
  return TRANSACTIONS.filter((t) => t.order?.deliveryNo === deliveryNo && !t.header.isTraining).map((t) => ({
    transactionId: t.header.transactionId,
    storeId: t.header.storeId,
    receiptNumber: t.header.receiptNumber,
    kind: t.header.exchangeGroupId ? (t.header.isReturn ? 'ExchangeReturn' : 'ExchangeSale') : t.header.isReturn ? 'Return' : 'Sale',
    state: STATE[t.header.status] ?? t.header.status,
  }))
}

/* Ticket 1015 vitest fixtures: the `connected[]` the BackOffice console door (4699) SERVES for the prototype's
 * transactions, reconciled with the door as built (`PosConnectedSources.cs`, spec 4695 review). Each document is
 * `{ kind, key, label, state, source, link }` (spec 4695 §Console, glossary "Connected document"):
 *  - `kind` codes: original | return | exchange | delivery | order | shadow | sap | billing | shift | insurance | nphies.
 *  - `key`: the document's own number (the other TransactionId, the delivery no, the order no, the receipt number for the
 *    shadow trx and SAP, the billing document, the shift id, the authorization id).
 *  - `label`: one line of the server's own words about it (a receipt number for a transaction).
 *  - `state`: a transaction's state (`Invoiced`, ...), the shift's status (`OPEN` / `CLOSED`), 4649's undispense state
 *    (`Ready`, `Pending`, `Failed`, `Done`), or the door's own words where a source has none: `found`, `notFound`,
 *    `deleted` (delivery), `pending` / `failed` / `processed` (the IDoc entry, the billing queue); '' for the claim;
 *    `unavailable` when the source could not be read.
 *  - `link`: the one value the route takes, or null: the order's is the OMS document number found for it, the billing's
 *    the created document, Nphies' the authorization only while 4649's rule links it (Ready / Pending / Failed).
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
  delivery: 'PosTransactionOrder.DeliveryNo',
  order: 'PosTransactionOrder.OrderNo',
  shadow: 'RetailTrx',
  sap: 'IDocEntry / IDocDocument',
  billing: 'BillingProcessQueue',
  shift: 'PosShiftTransactionLink → PosShift',
  insurance: 'PosTransactionInsurance',
  nphies: "NphiesUndispenseRequest (4649's rule)",
}

/** The IDoc entry's state from the prototype's IDoc status: 53 posted, 51 an error, anything else still on the rail. */
const SAP_STATE: Record<string, string> = { '53': 'processed', '51': 'failed' }
/** 4649's undispense state from the prototype's Nphies state; '' when there is nothing to undispense. */
const NPHIES_STATE: Record<string, string> = { READY_TO_UNDISPENSE: 'Ready', UNDISPENSED: 'Done', DISPENSED: '' }
const NPHIES_LINKS = new Set(['Ready', 'Pending', 'Failed'])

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
    docs.push(orig ? trx('original', orig.header) : { kind: 'original', key: h.originalTransactionId, label: '', state: 'notFound', source: SOURCE.original, link: null })
  }
  for (const r of TRANSACTIONS.filter((x) => x.header.originalTransactionId === h.transactionId && x.header.isReturn)) docs.push(trx('return', r.header))
  if (h.exchangePairTransactionId) {
    const pair = byId(h.exchangePairTransactionId)
    if (pair) docs.push(trx('exchange', pair.header))
  }
  if (t.order) {
    const ord = t.order
    docs.push({
      kind: 'delivery',
      key: ord.deliveryNo,
      label: ['delivery', ord.deliveryType, ord.refDocumentSource, ord.orderDate.replace('T', ' ').slice(0, 16)].filter(Boolean).join(' · '),
      state: 'found',
      source: SOURCE.delivery,
      link: ord.deliveryNo,
    })
    // The order's OMS document is the delivery's RefDocumentNo; here the order number is itself one.
    docs.push({ kind: 'order', key: ord.orderNo, label: `OMS document ${ord.orderNo}`, state: 'found', source: SOURCE.order, link: ord.orderNo })
  }
  if (o.shadow)
    docs.push({
      kind: 'shadow',
      key: h.receiptNumber,
      label: `store ${h.storeId} · TrxType 1 · TrxStatus ${o.shadow.trxStatus}${o.shadow.isNewPos ? ' · NewPos' : ''}`,
      state: 'found',
      source: SOURCE.shadow,
      link: h.receiptNumber,
    })
  if (o.sap)
    docs.push({
      kind: 'sap',
      key: h.receiptNumber,
      label: `IDoc ${h.isReturn ? 'RETURN' : 'SALE'} · ${o.sap.billingNumber ? `billing ${o.sap.billingNumber}` : 'no billing number'}`,
      state: SAP_STATE[o.sap.status] ?? 'pending',
      source: SOURCE.sap,
      link: h.receiptNumber,
    })
  if (o.billing)
    docs.push({
      kind: 'billing',
      key: o.billing.billingHeaderId,
      label: `billing document ${o.billing.billingHeaderId} · delivery ${o.billing.refDocumentNo}`,
      state: o.billing.status === 'PROCESSED' ? 'processed' : 'pending',
      source: SOURCE.billing,
      link: o.billing.billingHeaderId,
    })
  docs.push({
    kind: 'shift',
    key: o.shift.shiftId,
    label: `business day ${o.shift.businessDay}${o.shift.closedAt ? ` · closed ${o.shift.closedAt.replace('T', ' ').slice(0, 16)}` : ''}`,
    state: o.shift.status,
    source: SOURCE.shift,
    link: null,
  })
  if (t.insurance) {
    const ins = t.insurance
    docs.push({
      kind: 'insurance',
      key: ins.authorizationId,
      label: `payer ${ins.payerCode} · approval ${ins.referenceNumber} · authorization ${ins.authorizationId} · patient ${ins.patientId}`,
      state: '',
      source: SOURCE.insurance,
      link: ins.authorizationId,
    })
    if (o.nphies) {
      const state = NPHIES_STATE[o.nphies.state] ?? ''
      docs.push({ kind: 'nphies', key: ins.authorizationId, label: o.nphies.note, state, source: SOURCE.nphies, link: NPHIES_LINKS.has(state) ? ins.authorizationId : null })
    }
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

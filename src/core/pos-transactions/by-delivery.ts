/**
 * The delivery's back-link to the POS invoice that billed it (ticket 1015; BackOffice spec 4695, door 4699):
 * `GET PosTransactionConsole/ByDelivery?deliveryNo=` — the non-training NewPos transactions whose
 * `PosTransactionOrder.DeliveryNo` matches, with store, receipt, kind and state. Behind `PosTransactionConsole:03`; not
 * audited by the server (keys only — opening the console audits).
 *
 * In `core/` because the OMS delivery page (`features/oms/document`) draws it and the console is another feature.
 *
 * Built against the spec's contract before the door existed. Assumed, for BackOffice 4699 to reconcile: the answer is a
 * bare array of `{ transactionId, storeId, receiptNumber, kind, state }` (a `{ rows }` envelope is read too), `kind` and
 * `state` the console's own codes (`Sale|Return|ExchangeSale|ExchangeReturn`, `Invoiced|OpenAtStore|Voided`). A row with
 * no `transactionId` cannot be opened and is dropped.
 */
import { api } from '@/core/api'
import type { Permissions } from '@/core/permissions'
import { canViewPosTransactions, posTransactionPath } from './access'

export interface ByDeliveryRow {
  transactionId: string
  storeId: string
  receiptNumber: string
  kind: string
  state: string
}

type Obj = Record<string, unknown>
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

export function readByDelivery(v: unknown): ByDeliveryRow[] {
  const rows = Array.isArray(v) ? v : typeof v === 'object' && v !== null && Array.isArray((v as Obj).rows) ? ((v as Obj).rows as unknown[]) : []
  return rows
    .map((x) => {
      const o: Obj = typeof x === 'object' && x !== null ? (x as Obj) : {}
      return { transactionId: str(o.transactionId).trim(), storeId: str(o.storeId), receiptNumber: str(o.receiptNumber), kind: str(o.kind), state: str(o.state) }
    })
    .filter((r) => r.transactionId !== '')
}

export const byDeliveryKey = (deliveryNo: string) => ['pos-transactions', 'by-delivery', deliveryNo] as const

/** `GET PosTransactionConsole/ByDelivery?deliveryNo=`. */
export async function posTransactionsByDelivery(deliveryNo: string): Promise<ByDeliveryRow[]> {
  return readByDelivery(await api.get<unknown>('PosTransactionConsole/ByDelivery', { deliveryNo: deliveryNo.trim() }))
}

export interface DeliveryInvoiceLink {
  to: string
  receiptNumber: string
  storeId: string
  /** A return or exchange-return leg: said "Return", not "Invoice". */
  isReturn: boolean
  state: string
}

/** One Invoice link per transaction, and none at all without `PosTransactionConsole:03`. */
export function deliveryInvoiceLinks(rows: ByDeliveryRow[], p: Permissions): DeliveryInvoiceLink[] {
  if (!canViewPosTransactions(p)) return []
  return rows.map((r) => ({
    to: posTransactionPath(r.transactionId),
    receiptNumber: r.receiptNumber,
    storeId: r.storeId,
    isReturn: r.kind === 'Return' || r.kind === 'ExchangeReturn',
    state: r.state,
  }))
}

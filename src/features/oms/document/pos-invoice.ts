/**
 * The delivery page's Invoice back-link (ticket 1015; BackOffice spec 4695, door 4699): which delivery number, if any,
 * Document Details asks `PosTransactionConsole/ByDelivery` about. Pure.
 *
 * Both routes (`/oms/delivery/:no` and `/oms/document/:no`) draw the page, so the PAYLOAD's category decides, not the
 * route: only a delivery (category `D`) was billed by a POS transaction. And only a holder of `PosTransactionConsole:03`
 * asks: without it there is nothing to show, and no call to refuse.
 */
import type { Permissions } from '@/core/permissions'
import { canViewPosTransactions } from '@/core/pos-transactions/access'
import { isDeliveryCategory } from './actions'

export function posInvoiceAsk(doc: { documentNo: string; documentCategory?: string | null }, p: Permissions): string | null {
  const no = (doc.documentNo ?? '').trim()
  if (no === '' || !isDeliveryCategory(doc.documentCategory) || !canViewPosTransactions(p)) return null
  return no
}

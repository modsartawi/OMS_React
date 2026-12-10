/**
 * The address that opens one sale by its store and transaction number: the Invoices screen
 * (`features/reports/retail-invoice`, `/reports/invoice?store=&trx=`), which searches a linked number at once
 * (`criteriaFromLink`). The POS console's shadow-trx card links there the same way.
 *
 * In `core/` because a feature may not import another: the Wasfaty+ order console's "Invoiced" event (oms 1072, BackOffice
 * spec 5048 D3 — the link built from `WpInvoice`'s store and transaction number) links here too.
 */
import type { Permissions } from '@/core/permissions'

export const RETAIL_INVOICE_PATH = '/reports/invoice'

/**
 * The Invoices screen's one grant (oms 914: off the one permissions answer), read by the nav leaf, the screen's guard and
 * every link into it (a link a user may not follow only opens a denial): `RetailInvoice:03`. ⚠️ It only hides:
 * `Search` and `Download` re-check the grant server-side. Here, not in the screen's feature, because the Wasfaty+ order
 * console's invoice link reads it too and a feature may not import another.
 */
export const canOpenRetailInvoice = (p: Permissions): boolean => p.has('RetailInvoice:03')

export const retailInvoicePath = (storeCode: string, trxNumber: string): string => {
  const q = new URLSearchParams()
  if (storeCode.trim()) q.set('store', storeCode.trim())
  q.set('trx', trxNumber.trim())
  return `${RETAIL_INVOICE_PATH}?${q.toString()}`
}

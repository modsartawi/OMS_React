/**
 * The address that opens one sale by its store and transaction number: the Invoices screen
 * (`features/reports/retail-invoice`, `/reports/invoice?store=&trx=`), which searches a linked number at once
 * (`criteriaFromLink`). The POS console's shadow-trx card links there the same way.
 *
 * In `core/` because a feature may not import another: the Wasfaty+ order console's "Invoiced" event (oms 1072, BackOffice
 * spec 5048 D3 — the link built from `WpInvoice`'s store and transaction number) links here too.
 */
export const RETAIL_INVOICE_PATH = '/reports/invoice'

export const retailInvoicePath = (storeCode: string, trxNumber: string): string => {
  const q = new URLSearchParams()
  if (storeCode.trim()) q.set('store', storeCode.trim())
  q.set('trx', trxNumber.trim())
  return `${RETAIL_INVOICE_PATH}?${q.toString()}`
}

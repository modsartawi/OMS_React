import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ReceiptText } from 'lucide-react'
import type { Permissions } from '@/core/permissions'
import { byDeliveryKey, deliveryInvoiceLinks, posTransactionsByDelivery } from '@/core/pos-transactions/by-delivery'
import { buttonClass } from '@/core/ui/control-classes'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { posInvoiceAsk } from './pos-invoice'

/**
 * The delivery's Invoice link(s) in the page header (ticket 1015; BackOffice spec 4695, door 4699): one per NewPos
 * transaction that billed this delivery, each opening the POS transaction console. Only a holder of
 * `PosTransactionConsole:03` asks (`./pos-invoice`), and only for a delivery. A failed or empty answer draws nothing: the
 * link is a convenience beside the page, never a reason to block it.
 */
export default function PosInvoiceLinks({ document, permissions }: { document: { documentNo: string; documentCategory?: string | null }; permissions: Permissions }) {
  const { t } = useTranslation('document')
  const deliveryNo = posInvoiceAsk(document, permissions)
  const read = useQuery({
    queryKey: byDeliveryKey(deliveryNo ?? ''),
    queryFn: () => posTransactionsByDelivery(deliveryNo!),
    enabled: deliveryNo !== null,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const links = deliveryNo !== null && read.data ? deliveryInvoiceLinks(read.data, permissions) : []
  return (
    <>
      {links.map((l) => (
        <Link
          key={l.to}
          to={l.to}
          className={buttonClass('outlined')}
          title={t('posInvoice.title', { receipt: fsi(l.receiptNumber), store: fsi(l.storeId) })}
          data-pos-invoice={l.receiptNumber}
        >
          <ReceiptText className="h-3.5 w-3.5" aria-hidden />
          {l.isReturn ? t('posInvoice.return') : t('posInvoice.invoice')}
          <span className="font-mono text-xs">
            <Ltr>{l.receiptNumber}</Ltr>
          </span>
        </Link>
      ))}
    </>
  )
}

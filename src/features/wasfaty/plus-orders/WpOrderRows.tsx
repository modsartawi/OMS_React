import { useTranslation } from 'react-i18next'
import type { WpOrderSearchRow } from '@/core/models/wasfaty-plus-orders'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { formatDateTime } from '@/core/util/date-format'
import { listText } from '@/core/util/list-format'

const NS = 'wasfaty-plus-orders'

/**
 * A table of orders, each with an **Open**, the opened one marked (oms 1071's matches, shared by 1073's store list): the
 * order no, created time, store, status, patient and the MASKED national id. `matchedBy` shows the kinds of number a
 * search matched; the store list has none.
 */
export default function WpOrderRows({
  label,
  orders,
  openId,
  onOpen,
  matchedBy = false,
}: {
  label: string
  orders: WpOrderSearchRow[]
  openId: string | null
  onOpen: (orderId: string) => void
  matchedBy?: boolean
}) {
  const { t, i18n } = useTranslation(NS)
  return (
    <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
      <table className="w-full text-xs" aria-label={label}>
        <thead className="text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-start font-medium">{t('matches.orderNo')}</th>
            <th className="px-3 py-2 text-start font-medium">{t('matches.created')}</th>
            <th className="px-3 py-2 text-start font-medium">{t('matches.store')}</th>
            <th className="px-3 py-2 text-start font-medium">{t('matches.status')}</th>
            <th className="px-3 py-2 text-start font-medium">{t('matches.patient')}</th>
            <th className="px-3 py-2 text-start font-medium">{t('matches.nationalId')}</th>
            {matchedBy && <th className="px-3 py-2 text-start font-medium">{t('matches.matchedBy')}</th>}
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.orderId} data-match={o.orderId} className={o.orderId === openId ? 'bg-primary/10' : 'border-t border-border/40'}>
              <td className="px-3 py-1.5 font-medium">
                <Ltr>{o.orderNo}</Ltr>
              </td>
              <td className="px-3 py-1.5">
                <Ltr>{formatDateTime(o.createdTime)}</Ltr>
              </td>
              <td className="px-3 py-1.5">
                <Ltr>{o.storeCode}</Ltr>
              </td>
              <td className="px-3 py-1.5">
                <Ltr>{o.orderStatus}</Ltr>
              </td>
              <td className="px-3 py-1.5">
                <bdi>{o.patientName}</bdi>
              </td>
              <td className="px-3 py-1.5">
                <Ltr>{o.maskedNationalId}</Ltr>
              </td>
              {matchedBy && <td className="px-3 py-1.5">{listText(o.matchedBy.map((k) => t(`kind.${k}`)), i18n.language)}</td>}
              <td className="px-3 py-1.5 text-end">
                <Button variant="secondary" onClick={() => onOpen(o.orderId)} aria-pressed={o.orderId === openId} data-open-order={o.orderId}>
                  {t('matches.open')}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

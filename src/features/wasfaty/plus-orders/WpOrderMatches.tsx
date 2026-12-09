import { useTranslation } from 'react-i18next'
import { SearchX } from 'lucide-react'
import type { WpOrderSearchResult } from '@/core/models/wasfaty-plus-orders'
import Button from '@/core/ui/Button'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { listText } from '@/core/util/list-format'
import { formatFigure } from '@/core/util/number-format'

const NS = 'wasfaty-plus-orders'

/**
 * What one search found (oms 1071; BackOffice 5049 `POST WasfatyWeb/WpOrders/Search`): the matching orders, newest first
 * as the server sends them, each with an **Open**; or **no order found**, naming the kinds of number searched (story 4),
 * so a typo reads differently from a missing order. The national id shows ONLY masked: finding is not a reveal (story 27).
 */
export default function WpOrderMatches({
  term,
  result,
  openId,
  onOpen,
}: {
  term: string
  result: WpOrderSearchResult
  openId: string | null
  onOpen: (orderId: string) => void
}) {
  const { t, i18n } = useTranslation(NS)

  if (result.orders.length === 0) {
    const kinds = listText(
      result.searchedBy.map((k) => t(`kind.${k}`)),
      i18n.language,
      'disjunction',
    )
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-find-state="nothingFound">
        <SearchX className="mx-auto mb-2 h-5 w-5" aria-hidden />
        <p>{t('find.nothingFound', { kinds })}</p>
        <p className="mt-1 text-xs">
          <Ltr>{term}</Ltr>
        </p>
      </div>
    )
  }

  const n = result.orders.length
  return (
    <div className="space-y-2" data-find-state="found">
      <p className="text-xs text-muted-foreground" data-testid="wp-orders-count">
        {t('find.count', { count: n, n: fsi(formatFigure(n)) })}
      </p>
      {result.isTruncated && (
        <p className="text-xs text-muted-foreground" data-truncated>
          {t('find.truncated')}
        </p>
      )}
      <div className="overflow-x-auto rounded-lg border border-border/60 bg-card">
        <table className="w-full text-xs" aria-label={t('matches.label')}>
          <thead className="text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-start font-medium">{t('matches.orderNo')}</th>
              <th className="px-3 py-2 text-start font-medium">{t('matches.created')}</th>
              <th className="px-3 py-2 text-start font-medium">{t('matches.store')}</th>
              <th className="px-3 py-2 text-start font-medium">{t('matches.status')}</th>
              <th className="px-3 py-2 text-start font-medium">{t('matches.patient')}</th>
              <th className="px-3 py-2 text-start font-medium">{t('matches.nationalId')}</th>
              <th className="px-3 py-2 text-start font-medium">{t('matches.matchedBy')}</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {result.orders.map((o) => (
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
                <td className="px-3 py-1.5">{listText(o.matchedBy.map((k) => t(`kind.${k}`)), i18n.language)}</td>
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
    </div>
  )
}

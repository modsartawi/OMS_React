import { useTranslation } from 'react-i18next'
import { SearchX } from 'lucide-react'
import type { WpOrderSearchResult } from '@/core/models/wasfaty-plus-orders'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { listText } from '@/core/util/list-format'
import { formatFigure } from '@/core/util/number-format'
import WpOrderRows from './WpOrderRows'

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
      <WpOrderRows label={t('matches.label')} orders={result.orders} openId={openId} onOpen={onOpen} matchedBy />
    </div>
  )
}

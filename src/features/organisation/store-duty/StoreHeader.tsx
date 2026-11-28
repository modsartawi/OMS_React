import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { boardQuery } from '@/core/organisation/board-query'
import type { OrgBoardPosition } from '@/core/organisation/board'
import Ltr from '@/core/ui/Ltr'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { storeContext } from './store-list'

/**
 * The store page's header (oms 1003): the code and name, then the chain "patch · holder › senior …" from the board
 * read, with "vacant, acting X" where it applies. The store's class pill waits on `classCode` on the board's store
 * card (a BackOffice follow-up), so it is not shown.
 */
export default function StoreHeader({ storeCode }: { storeCode: string }) {
  const { t, i18n } = useTranslation('store-duty')
  const board = useQuery(boardQuery())
  const ctx = storeContext(board.data, storeCode)

  const who = (p: OrgBoardPosition) =>
    p.holder
      ? localizedName(p.holder, i18n.language)
      : p.acting
        ? t('store.vacantActing', { name: fsi(localizedName(p.acting, i18n.language)) })
        : t('store.vacant')

  return (
    <header className="flex flex-col gap-1" data-store-header={storeCode}>
      <h2 className="flex flex-wrap items-baseline gap-2 text-base font-semibold">
        <span className="font-mono">
          <Ltr>{storeCode}</Ltr>
        </span>
        {ctx && (
          <span className="font-normal">
            <bdi>{ctx.store.nameEn}</bdi>
          </span>
        )}
      </h2>
      {ctx ? (
        <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground" data-store-chain="">
          {[ctx.patch, ...ctx.above].map((p, i) => (
            <span key={p.positionId} className="inline-flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3 rtl:rotate-180" aria-hidden />}
              <bdi className="font-medium text-foreground">{localizedName(p, i18n.language)}</bdi>
              <bdi>{who(p)}</bdi>
            </span>
          ))}
        </p>
      ) : (
        board.isSuccess && <p className="text-xs text-muted-foreground">{t('store.notOnBoard')}</p>
      )}
    </header>
  )
}

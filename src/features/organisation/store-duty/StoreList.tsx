import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { boardQuery } from '@/core/organisation/board-query'
import { apiErrorMessage } from '@/core/api'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import { localizedName } from '@/core/util/localized-name'
import { fsi } from '@/core/util/bidi'
import { patchGroups } from './store-list'

export interface StoreListProps {
  storeCode: string | null
  onPick: (storeCode: string) => void
}

/**
 * The store list (oms 1003): a search box, then the stores grouped by patch under sticky "patch — holder" headers, from
 * the core board read (one cache entry with the hierarchy board). Each row: the code, the name and "yours". The
 * roster-today T / P marks and the waiting dot need a door the server does not have yet (BackOffice follow-up
 * `StoreDutyWeb/Stores`), so they are left out rather than guessed.
 */
export default function StoreList({ storeCode, onPick }: StoreListProps) {
  const { t, i18n } = useTranslation('store-duty')
  const [search, setSearch] = useState('')
  const board = useQuery(boardQuery())
  const groups = patchGroups(board.data, search)

  return (
    <nav aria-label={t('store.listLabel')} className="flex min-h-0 flex-col gap-2" data-store-list="">
      <Input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label={t('store.searchLabel')}
        placeholder={t('store.searchPlaceholder')}
        wrapperClassName="w-full"
      />
      {board.isError && <ErrorBanner message={apiErrorMessage(board.error, t('store.loadFailed'))} />}
      {board.isPending && <p className="text-xs text-muted-foreground">{t('store.loading')}</p>}
      {board.isSuccess && groups.length === 0 && <p className="text-xs text-muted-foreground">{t('store.listEmpty')}</p>}
      <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border">
        {groups.map((g) => {
          const who = g.holder
            ? localizedName(g.holder, i18n.language)
            : g.acting
              ? t('store.vacantActing', { name: fsi(localizedName(g.acting, i18n.language)) })
              : t('store.vacant')
          return (
            <section key={g.positionId} data-patch={g.positionId}>
              <h3 className="sticky top-0 z-10 flex flex-wrap items-baseline gap-1 border-b border-border bg-muted px-2 py-1 text-xs font-semibold">
                <bdi>{localizedName(g, i18n.language)}</bdi>
                <span className="font-normal text-muted-foreground">
                  <bdi>{who}</bdi>
                </span>
              </h3>
              <ul>
                {g.stores.map((s) => (
                  <li key={s.storeCode}>
                    <button
                      type="button"
                      onClick={() => onPick(s.storeCode)}
                      aria-current={s.storeCode === storeCode ? 'true' : undefined}
                      className={`flex w-full items-center gap-2 px-2 py-1 text-start text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${
                        s.storeCode === storeCode ? 'bg-primary/10 font-medium' : ''
                      }`}
                      data-store-row={s.storeCode}
                    >
                      <span className="font-mono">
                        <Ltr>{s.storeCode}</Ltr>
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        <bdi>{s.nameEn}</bdi>
                      </span>
                      {s.closed && <span className="text-danger">{t('store.closed')}</span>}
                      {s.yours && <span className="rounded-full bg-post-050 px-1.5 text-post-800">{t('store.yours')}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">{t('store.marksGap')}</p>
    </nav>
  )
}

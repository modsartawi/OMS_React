import { useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import ScreenGate from '@/core/ui/ScreenGate'
import { canOpenWasfatyPlusOrders } from '@/core/wasfaty/access'
import ReferenceSearch from '@/core/wasfaty/ReferenceSearch'
import { wpOrderSearchKey, wpOrdersApi } from './api'
import WpOrderMatches from './WpOrderMatches'
import WpOrderStoreList from './WpOrderStoreList'
import WpOrderView from './WpOrderView'

const NS = 'wasfaty-plus-orders'

/**
 * **Wasfaty+ orders** (oms 1071; BackOffice spec 5048, doors 5049 `POST WasfatyWeb/WpOrders/Search|Detail`), read-only:
 * one box finds an order by its order no, order id, erx reference or national id; the matches list newest first; one
 * opens with its header, patient (national id masked) and lines. Or (oms 1073, door 5053) a store's orders by date range
 * and status; and the patient's full details on a logged request (door 5052).
 *
 * 🚩 Nothing rides in the address (D2): the term may be a national id and an order id is base64, so both live in page
 * state and travel in POST bodies. A link to this page opens it empty.
 *
 * Gated by the console's own new grant (`canOpenWasfatyPlusOrders`, `WasfatyPlusOrders:03`). The gate hides; the door
 * refuses.
 */
export default function WpOrdersPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenWasfatyPlusOrders} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <WpOrdersBody />
    </ScreenGate>
  )
}

function WpOrdersBody() {
  const { t } = useTranslation(NS)
  // Two ways to find (1073): the search box, or a store's list by date and status. Both stay mounted, so switching keeps
  // what each found; the opened order below is shared by both.
  const [mode, setMode] = useState<'search' | 'store'>('search')
  const [openId, setOpenId] = useState<string | null>(null)
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('mode.label')} data-find-mode={mode}>
        {(['search', 'store'] as const).map((m) => (
          <Button key={m} variant={mode === m ? 'secondary' : 'ghost'} aria-pressed={mode === m} onClick={() => setMode(m)} data-mode={m}>
            {t(`mode.${m}`)}
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-3" hidden={mode !== 'search'}>
        <FindBySearch openId={openId} onOpen={setOpenId} />
      </div>
      <div className="flex flex-col gap-3" hidden={mode !== 'store'}>
        <WpOrderStoreList openId={openId} onOpen={setOpenId} />
      </div>
      {openId !== null && <WpOrderView key={openId} orderId={openId} onClose={() => setOpenId(null)} />}
    </div>
  )
}

/** The one search box and what it found. The term is in memory only. */
function FindBySearch({ openId, onOpen }: { openId: string | null; onOpen: (orderId: string | null) => void }) {
  const { t } = useTranslation(NS)
  const [term, setTerm] = useState('')

  const search = useQuery({
    queryKey: wpOrderSearchKey(term),
    queryFn: () => wpOrdersApi.search(term),
    enabled: term !== '',
    retry: false,
  })

  const onSearch = useCallback(
    (next: string) => {
      onOpen(null)
      // The same term would not refetch on its own: ask the door again.
      if (next === term) void search.refetch()
      else setTerm(next)
    },
    [term, search, onOpen],
  )

  return (
    <>
      <ReferenceSearch ns={NS} reference={term} onSearch={onSearch} testId="wp-orders-search" />
      {term === '' ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-find-state="idle">
          {t('find.prompt')}
        </p>
      ) : search.isFetching || search.status === 'pending' ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" data-find-state="reading">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('find.reading')}
        </p>
      ) : search.status === 'error' ? (
        <div data-find-state="failed">
          <ErrorBanner title={t('find.failedTitle')} message={apiErrorMessage(search.error, t('find.failedFallback'))} className="p-3" />
        </div>
      ) : (
        <WpOrderMatches term={term} result={search.data} openId={openId} onOpen={onOpen} />
      )}
    </>
  )
}

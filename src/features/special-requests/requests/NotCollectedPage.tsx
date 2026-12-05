import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { SrAccess, SrNotCollectedLine } from '@/core/models/special-requests'
import { canOpenSpecialRequests } from '@/core/special-requests/access'
import { dayOf } from '@/core/special-requests/requests'
import { srRequestHref } from '@/core/special-requests/routes'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { formatPair, fsi } from '@/core/util/bidi'
import { SR_KEYS, srApi } from './api'
import { NS, SrFrame, SrOff, StorePair, useSr, useSrAccess } from './parts'

/** The windows offered; 0 = the server's default (30 days). */
const WINDOWS = [
  { days: 0, key: 'days30' },
  { days: 90, key: 'days90' },
  { days: 366, key: 'days366' },
] as const

/**
 * Special requests — stock not collected (BackOffice spec 4780 review R6, from ticket 4786's `GET SpecialRequests/NotCollected`):
 * each line a customer did not collect within the collect days, with the units that came and the warehouse they came from, so
 * the store returns or transfers them. A store user reads their stores; a reader with the view-all grant (the supply room) every
 * store. Behind `SpecialRequests:01` or `:03`, as the server's door. Cards, not a grid: no sideways scroll.
 */
export default function NotCollectedPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate can={canOpenSpecialRequests} ns={NS} t={(k) => t(k)} title={t('notCollected.title')} subtitle={t('notCollected.subtitle')}>
        <NotCollected />
      </ScreenGate>
    </SrFrame>
  )
}

function NotCollected() {
  const { t } = useSr()
  const { access, off } = useSrAccess()
  if (off) return <SrOff />
  if (access.isError) return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(access.error, t('failed'))} />
  if (!access.data) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />
  if (!access.data.canViewAll && access.data.stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-sr-no-store="">
        {t('store.noStore')}
      </p>
    )
  return <Lines access={access.data} />
}

function Lines({ access }: { access: SrAccess }) {
  const { t } = useSr()
  const [store, setStore] = useState('')
  const [days, setDays] = useState(0)
  const list = useQuery({ queryKey: SR_KEYS.notCollected(store, days), queryFn: () => srApi.notCollected(store, days), retry: false })
  const severalStores = access.canViewAll || access.stores.length > 1
  const rows = list.data ?? []

  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-not-collected-list="">
      <div className="flex flex-wrap items-end gap-3">
        {access.stores.length > 1 && (
          <Field label={t('notCollected.pickStore')} className="min-w-0 max-w-full">
            <Select value={store} onChange={(e) => setStore(e.target.value)} className="max-w-full" data-sr-store-pick="">
              <option value="">{access.canViewAll ? t('notCollected.everyStore') : t('notCollected.allStores')}</option>
              {access.stores.map((s) => (
                <option key={s} value={s}>
                  {fsi(s)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('notCollected.days')}>
          <span className="text-xs text-muted-foreground">{t('notCollected.days')}</span>
          {WINDOWS.map((w) => (
            <Chip key={w.key} on={days === w.days} onClick={() => setDays(w.days)} data-sr-days={w.days}>
              {t(`notCollected.${w.key}`)}
            </Chip>
          ))}
        </div>
      </div>
      {list.isError && <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />}
      {!list.data && !list.isError && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />}
      {list.data && (
        <>
          <p className="text-xs text-muted-foreground">{t('notCollected.count', { n: fsi(String(rows.length)) })}</p>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-sr-empty="">
              {t('notCollected.empty')}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {rows.map((r) => (
                <LineCard key={r.lineId} line={r} showStore={severalStores} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** One line: the item, the units that came, where it goes back, its days, and its request. */
function LineCard({ line, showStore }: { line: SrNotCollectedLine; showStore: boolean }) {
  const { t, lang } = useSr()
  const units = line.approvedQty > 0 ? line.approvedQty : line.qty
  return (
    <li className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-border p-3" data-sr-not-collected={line.lineId}>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 break-words text-sm font-medium">
          {line.item ? <Ltr>{formatPair(line.item, line.description)}</Ltr> : <bdi>{line.description}</bdi>}
        </span>
        <span className="text-xs text-muted-foreground">{t('notCollected.came', { n: fsi(String(units)) })}</span>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {showStore && <StorePair request={line} />}
        {line.warehouse ? (
          <span>{t('notCollected.returnTo', { warehouse: fsi(formatPair(line.warehouse, line.storageLocation)) })}</span>
        ) : (
          <span className="text-attention-800" data-sr-no-warehouse="">
            {t('notCollected.noWarehouse')}
          </span>
        )}
        <span className="text-muted-foreground">{t('notCollected.arrivedOn', { date: fsi(dayOf(line.arrivedOn)) })}</span>
        <span className="text-muted-foreground">{t('notCollected.notCollectedOn', { date: fsi(dayOf(line.notCollectedOn)) })}</span>
      </div>
      <Link to={srRequestHref(line.requestId, lang)} className="text-sm text-primary underline-offset-2 hover:underline" data-sr-open={line.requestId}>
        {t('lists.open')}
      </Link>
    </li>
  )
}

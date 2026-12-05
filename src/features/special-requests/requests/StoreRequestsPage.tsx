import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { Loader2, Plus } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { SrAccess, SrRequest } from '@/core/models/special-requests'
import { canOpenSpecialRequests } from '@/core/special-requests/access'
import { dayOf, daysSince, isFinalLine, storeListOrder } from '@/core/special-requests/requests'
import { serverQueryOf, shownRows, srListFilterOf } from '@/core/special-requests/lists'
import { srNewHref, srRequestHref, srStoreHref } from '@/core/special-requests/routes'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { buttonClass } from '@/core/ui/control-classes'
import { fsi } from '@/core/util/bidi'
import { SR_KEYS, srApi } from './api'
import { Customer, LineItem, LineState, NS, RequestBadge, SrFrame, SrOff, StorePair, useSr, useSrAccess } from './parts'

type Tab = 'open' | 'closed' | 'all'
const TABS: readonly Tab[] = ['open', 'closed', 'all']

/**
 * Special requests — the store's page (oms 1047, BackOffice spec 4780 / 4781-4786): the store's customer requests with their
 * state and age, an arrived one first (call the customer), each opening its own page; Raise a request for a store user.
 * The stores are the ones the server lists for the reader (`Access.stores`), never the session's store; a reader with the
 * view-all grant reads every store's, the customer masked. Behind `SpecialRequests:01` or `:03`; a 404 from `Access` =
 * the server's switch is off. Cards, not a grid: a store's small screen never scrolls sideways.
 */
export default function StoreRequestsPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate can={canOpenSpecialRequests} ns={NS} t={(k) => t(k)} title={t('store.title')} subtitle={t('store.subtitle')}>
        <StoreRequests />
      </ScreenGate>
    </SrFrame>
  )
}

function StoreRequests() {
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
  return <RequestList access={access.data} />
}

function RequestList({ access }: { access: SrAccess }) {
  const { t, lang } = useSr()
  // oms 1048: a link (the command center's store profile) may name the store and a state (`?store=&state=`, the filter its
  // count reads); the list then shows exactly those requests, until the reader clears it.
  const [params] = useSearchParams()
  const linked = srListFilterOf(params)
  const [store, setStore] = useState(linked.store)
  const [tab, setTab] = useState<Tab>('open')
  const state = serverQueryOf(linked).state
  const list = useQuery({ queryKey: SR_KEYS.list(store, state), queryFn: () => srApi.list({ store, state }), retry: false })
  const rows = useMemo(() => {
    const all = storeListOrder(list.data ?? [])
    if (linked.state) return shownRows(all, linked)
    return tab === 'all' ? all : all.filter((r) => (r.state === 'Closed') === (tab === 'closed'))
  }, [list.data, tab, linked.state])
  const severalStores = access.canViewAll || access.stores.length > 1

  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-store-list="">
      <div className="flex flex-wrap items-end gap-3">
        {access.stores.length > 1 && (
          <Field label={t('store.pickStore')} className="min-w-0 max-w-full">
            <Select value={store} onChange={(e) => setStore(e.target.value)} className="max-w-full" data-sr-store-pick="">
              <option value="">{t('store.allStores')}</option>
              {access.stores.map((s) => (
                <option key={s} value={s}>
                  {fsi(s)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {linked.state ? (
          <div className="flex flex-wrap items-center gap-2 text-sm" data-sr-linked={linked.state}>
            <span>{t('store.linked', { state: t(`state.${linked.state}`) })}</span>
            <Link to={srStoreHref(lang)} className="text-primary underline-offset-2 hover:underline" data-sr-linked-clear="">
              {t('store.showAll')}
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('store.show')}>
            {TABS.map((k) => (
              <Chip key={k} on={tab === k} onClick={() => setTab(k)} data-sr-tab={k}>
                {t(`store.tab.${k}`)}
              </Chip>
            ))}
          </div>
        )}
        {access.canRaise && access.stores.length > 0 && (
          <Link to={srNewHref(lang)} className={buttonClass('primary', 'ms-auto')} data-sr-raise="">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('store.raise')}
          </Link>
        )}
      </div>
      {list.isError && <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />}
      {!list.data && !list.isError && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />}
      {list.data && (
        <>
          <p className="text-xs text-muted-foreground">{t('store.count', { n: fsi(String(rows.length)) })}</p>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-sr-empty="">
              {t('store.empty')}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {rows.map((r) => (
                <RequestCard key={r.requestId} request={r} access={access} showStore={severalStores} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** One request as a card: state and age, the customer, each open line's state in words. The whole card opens it. */
function RequestCard({ request, access, showStore }: { request: SrRequest; access: SrAccess; showStore: boolean }) {
  const { t, lang } = useSr()
  const lines = request.state === 'Closed' ? request.lines : request.lines.filter((l) => !isFinalLine(l.state)).concat(request.lines.filter((l) => isFinalLine(l.state)))
  return (
    <li
      className={'min-w-0 rounded-lg border p-3 ' + (request.arrived ? 'border-attention-border bg-attention-050' : 'border-border')}
      data-sr-request={request.requestId}
    >
      <Link to={srRequestHref(request.requestId, lang)} className="flex min-w-0 flex-col gap-1.5 hover:underline-offset-2" aria-label={t('store.open')}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <RequestBadge request={request} />
          <span className="text-xs text-muted-foreground">{t(`kind.${request.kind}`, { defaultValue: request.kind })}</span>
          {showStore && (
            <span className="text-xs">
              <StorePair request={request} />
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {t('store.raised', { date: fsi(dayOf(request.raisedTime)) })}
          </span>
          {request.state !== 'Closed' && (
            <span className="text-xs text-muted-foreground" data-sr-age={daysSince(request.stateTime, new Date())}>
              {t('store.age', { days: fsi(String(daysSince(request.stateTime, new Date()))) })}
            </span>
          )}
        </div>
        <Customer request={request} access={access} />
        <ul className="flex min-w-0 flex-col gap-1.5">
          {lines.map((l) => (
            <li key={l.lineId} className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 text-sm">
              <span className="min-w-0 break-words">
                <LineItem line={l} />{' '}
                <span className="text-xs text-muted-foreground">{t('line.qty', { qty: fsi(String(l.qty)) })}</span>
              </span>
              <LineState line={l} request={request} />
            </li>
          ))}
        </ul>
        {request.oldNumber && (
          <span className="text-xs text-muted-foreground">
            {t('request.oldNumber')} <Ltr>{request.oldNumber}</Ltr>
          </span>
        )}
      </Link>
    </li>
  )
}

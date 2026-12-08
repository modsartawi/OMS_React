import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { ST_FINAL_STATES, type StAccess } from '@/core/models/store-targets'
import { canOpenStoreTargetRequests } from '@/core/store-targets/access'
import { stAskHref } from '@/core/store-targets/routes'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { buttonClass } from '@/core/ui/control-classes'
import { fsi } from '@/core/util/bidi'
import { ST_KEYS, stApi } from './api'
import { NS, RequestCard, Spinner, StFrame, useAccessGate, useSt } from './parts'

type Tab = 'open' | 'closed' | 'all'
const TABS: readonly Tab[] = ['open', 'closed', 'all']

/**
 * Store targets — the requests (oms 1064, BackOffice spec 4974 / 4978): a store's requests to change its month's target,
 * each with where it stands and who has it, opening its own page; "Ask for a change" for a store user. The stores are the
 * ones the server lists for the reader (`Access.stores`), never the session's store; a reader with view all or the target
 * owner reads every store's. A 404 from `Access` = the server's switch is off. Cards, not a grid: no sideways scroll.
 */
export default function StoreTargetRequestsPage() {
  const { t } = useSt()
  return (
    <StFrame>
      <ScreenGate can={canOpenStoreTargetRequests} ns={NS} t={(k) => t(k)} title={t('list.title')} subtitle={t('list.subtitle')}>
        <Body />
      </ScreenGate>
    </StFrame>
  )
}

function Body() {
  const { gate, access } = useAccessGate()
  const { t } = useSt()
  if (gate || !access) return gate
  if (!access.canViewAll && !access.canAnswer && access.stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-st-no-store="">
        {t('list.noStore')}
      </p>
    )
  return <RequestList access={access} />
}

function RequestList({ access }: { access: StAccess }) {
  const { t, lang } = useSt()
  const [store, setStore] = useState('')
  const [tab, setTab] = useState<Tab>('open')
  const list = useQuery({ queryKey: ST_KEYS.list({ store }), queryFn: () => stApi.list({ store }), retry: false })
  const rows = useMemo(
    () => (list.data ?? []).filter((r) => tab === 'all' || ST_FINAL_STATES.includes(r.state) === (tab === 'closed')),
    [list.data, tab],
  )
  const severalStores = access.canViewAll || access.canAnswer || access.stores.length > 1
  return (
    <div className="flex min-w-0 flex-col gap-3" data-st-list="">
      <div className="flex flex-wrap items-end gap-3">
        {access.stores.length > 1 && (
          <Field label={t('list.pickStore')} className="min-w-0 max-w-full">
            <Select value={store} onChange={(e) => setStore(e.target.value)} className="max-w-full" data-st-store-pick="">
              <option value="">{t('list.allStores')}</option>
              {access.stores.map((s) => (
                <option key={s} value={s}>
                  {fsi(s)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('list.show')}>
          {TABS.map((k) => (
            <Chip key={k} on={tab === k} onClick={() => setTab(k)} data-st-tab={k}>
              {t(`list.tab.${k}`)}
            </Chip>
          ))}
        </div>
        {access.canRaise && access.stores.length > 0 && (
          <Link to={stAskHref(lang)} className={buttonClass('primary', 'ms-auto')} data-st-ask="">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('list.ask')}
          </Link>
        )}
      </div>
      {list.isError && <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />}
      {!list.data && !list.isError && <Spinner />}
      {list.data && (
        <>
          <p className="text-xs text-muted-foreground">{t('list.count', { n: fsi(String(rows.length)) })}</p>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-st-empty="">
              {t('list.empty')}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {rows.map((r) => (
                <RequestCard key={r.requestId} request={r} showStore={severalStores} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

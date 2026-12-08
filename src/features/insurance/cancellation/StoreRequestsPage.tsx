import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { buttonClass } from '@/core/ui/control-classes'
import { fsi } from '@/core/util/bidi'
import { canOpenStoreCancellation } from './access'
import { IC_KEYS, icApi } from './api'
import { Age, Amounts, Day, Failed, IcFrame, IcOff, Loading, NS, Payer, StateBadge, useIc, useIcAccess, WaitBadge } from './parts'
import { icNewHref, icRequestHref } from './paths'
import { canWithdraw, requestReasonLabel } from './rules'
import { Withdraw } from './Withdraw'
import type { IcAccess, IcRequest } from './wire'

type Tab = 'waiting' | 'answered' | 'all'
const TABS: readonly Tab[] = ['waiting', 'answered', 'all']

/**
 * Insurance invoice cancellation — the store's requests (oms 1060, BackOffice spec 4960 / 4961): each with its state, the
 * invoice, the payer and the claim, its age and — while it waits — its due day, overdue said in words; a waiting one can be
 * withdrawn; a store user raises a new one. The stores are the server's list for the reader (`Access.stores`), never the
 * session's store; view all reads every store's. Behind `InsuranceCancellation:01` or `:03`; a 404 from `Access` = the
 * server's switch is off. Cards, not a grid: a till's screen never scrolls sideways.
 */
export default function StoreRequestsPage() {
  const { t } = useIc()
  return (
    <IcFrame>
      <ScreenGate can={canOpenStoreCancellation} ns={NS} t={(k) => t(k)} title={t('store.title')} subtitle={t('store.subtitle')}>
        <StoreRequests />
      </ScreenGate>
    </IcFrame>
  )
}

function StoreRequests() {
  const { t } = useIc()
  const { access, off } = useIcAccess()
  if (off) return <IcOff />
  if (access.isError) return <Failed error={access.error} />
  if (!access.data) return <Loading />
  if (!access.data.canViewAll && !access.data.canAnswer && access.data.stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-ic-no-store="">
        {t('store.noStore')}
      </p>
    )
  return <RequestList access={access.data} />
}

function RequestList({ access }: { access: IcAccess }) {
  const { t, lang } = useIc()
  const [store, setStore] = useState('')
  const [tab, setTab] = useState<Tab>('all')
  const list = useQuery({ queryKey: IC_KEYS.list(store, ''), queryFn: () => icApi.list(store, ''), retry: false })
  const rows = useMemo(() => {
    const all = list.data ?? []
    return tab === 'all' ? all : all.filter((r) => (r.state === 'Waiting') === (tab === 'waiting'))
  }, [list.data, tab])
  const severalStores = access.canViewAll || access.stores.length > 1

  return (
    <div className="flex min-w-0 flex-col gap-3" data-ic-store-list="">
      <div className="flex flex-wrap items-end gap-3">
        {access.stores.length > 1 && (
          <Field label={t('store.pickStore')} className="min-w-0 max-w-full">
            <Select value={store} onChange={(e) => setStore(e.target.value)} className="max-w-full" data-ic-store-pick="">
              <option value="">{t('store.allStores')}</option>
              {access.stores.map((s) => (
                <option key={s} value={s}>
                  {fsi(s)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('store.show')}>
          {TABS.map((k) => (
            <Chip key={k} on={tab === k} onClick={() => setTab(k)} data-ic-tab={k}>
              {t(`store.tab.${k}`)}
            </Chip>
          ))}
        </div>
        {access.canRaise && access.stores.length > 0 && (
          <Link to={icNewHref(lang)} className={buttonClass('primary', 'ms-auto')} data-ic-new="">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('store.new')}
          </Link>
        )}
      </div>
      {list.isError && <Failed error={list.error} />}
      {!list.data && !list.isError && <Loading />}
      {list.data && (
        <>
          <p className="text-xs text-muted-foreground">{t('store.count', { n: fsi(String(rows.length)) })}</p>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-ic-empty="">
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

/** One request as a card; its words open it, and a waiting one of the reader's store can be withdrawn in place. */
function RequestCard({ request: r, access, showStore }: { request: IcRequest; access: IcAccess; showStore: boolean }) {
  const { t, lang } = useIc()
  return (
    <li className={'flex min-w-0 flex-col gap-2 rounded-lg border p-3 ' + (r.overdue ? 'border-danger-border' : 'border-border')} data-ic-request={r.requestId}>
      <Link to={icRequestHref(r.requestId, lang)} className="flex min-w-0 flex-col gap-1.5 hover:underline-offset-2" aria-label={t('store.open')}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StateBadge state={r.state} />
          <WaitBadge request={r} />
          {showStore && (
            <span className="text-xs">
              <Ltr>{r.store}</Ltr>
            </span>
          )}
          <span className="text-xs text-muted-foreground">{t('store.raised', { date: fsi(r.raisedTime.slice(0, 10)) })}</span>
          <span className="text-xs text-muted-foreground" data-ic-age={r.ageHours}>
            {r.state === 'Waiting' ? t('store.waitingFor') : t('store.answeredAfter')} <Age hours={r.ageHours} />
          </span>
        </div>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <span className="min-w-0 break-words">
            <span className="text-xs text-muted-foreground">{t('request.invoice')} </span>
            <Ltr>{r.trxNumber}</Ltr>
          </span>
          <span className="text-xs text-muted-foreground">
            <Day stamp={r.invoiceDay} />
          </span>
          <Payer code={r.payerCode} name={r.payerName} />
        </div>
        <Amounts r={r} />
        <span className="min-w-0 break-words text-sm">
          <span className="text-xs text-muted-foreground">{t('request.reason')}: </span>
          <bdi>{requestReasonLabel(r, lang)}</bdi>
        </span>
        {r.note && (
          <span className="min-w-0 break-words text-xs text-muted-foreground">
            <bdi>{r.note}</bdi>
          </span>
        )}
      </Link>
      {canWithdraw(r, access) && <Withdraw requestId={r.requestId} />}
    </li>
  )
}

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { Filter, Loader2, X } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import type { SrAccess, SrRequest } from '@/core/models/special-requests'
import { canViewAllSpecialRequests } from '@/core/special-requests/access'
import { serverQueryOf, shownRows, SR_LIST_STATES, srListFilterOf, type SrListFilter } from '@/core/special-requests/lists'
import { dayOf, isFinalLine } from '@/core/special-requests/requests'
import { srListHref, srRequestHref } from '@/core/special-requests/routes'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { SR_KEYS, srListsApi } from './api'
import { RequestWaitBadge } from './lists-parts'
import { Customer, LineItem, LineState, NS, RequestBadge, SrFrame, SrOff, StorePair, useSr, useSrAccess } from './parts'

/**
 * Special requests — all requests (oms 1048, BackOffice spec 4780 / 4787): every store's requests, newest first (the
 * server's 500), filtered by state (or "arrived, call the customer"), store, item, the days the longest current wait has
 * lasted and overdue — the filter lives in the address, so the command center's store profile links here with the same
 * filter its counts read. An overdue request says so in words. Each card opens the request's page (web 1047). The
 * customer is masked outside the reader's own stores. Behind `SpecialRequests:03`. Cards: no sideways scroll.
 */
export default function AllRequestsPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate can={canViewAllSpecialRequests} ns={NS} keyPrefix="allAccess" t={(k) => t(k)} title={t('all.title')} subtitle={t('all.subtitle')}>
        <AllRequests />
      </ScreenGate>
    </SrFrame>
  )
}

function AllRequests() {
  const { t, lang } = useSr()
  const [params] = useSearchParams()
  const filter = srListFilterOf(params)
  const { access, off } = useSrAccess()
  const query = serverQueryOf(filter)
  const list = useQuery({ queryKey: SR_KEYS.all(query), queryFn: () => srListsApi.all(query), retry: false, enabled: !off })
  const listOff = list.error instanceof ApiError && list.error.statusCode === 404
  if (off || listOff) return <SrOff />
  const rows = list.data ? shownRows(list.data, filter) : null
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-all-list="">
      <FilterBar key={params.toString()} filter={filter} />
      {list.isError && <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />}
      {!rows && !list.isError && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />}
      {rows && (
        <>
          <p className="text-xs text-muted-foreground" data-sr-count={rows.length}>
            {t('store.count', { n: fsi(String(rows.length)) })}
          </p>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-sr-empty="">
              {t('all.empty')}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {rows.map((r) => (
                <RequestRow key={r.requestId} request={r} access={access.data} lang={lang} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** The filters, written to the address on Apply (and cleared to none); the page language is kept. */
function FilterBar({ filter }: { filter: SrListFilter }) {
  const { t, lang } = useSr()
  const [, setParams] = useSearchParams()
  const [draft, setDraft] = useState(filter)
  const apply = (next: SrListFilter) => {
    const href = srListHref('all', next, lang)
    setParams(new URLSearchParams(href.split('?')[1] ?? ''))
  }
  const set = <K extends keyof SrListFilter>(k: K, v: SrListFilter[K]) => setDraft((d) => ({ ...d, [k]: v }))
  return (
    <form
      className="flex min-w-0 flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        apply({ ...draft, store: draft.store.trim().toUpperCase(), item: draft.item.trim() })
      }}
      data-sr-filters=""
    >
      <Field label={t('all.filter.state')} className="min-w-0 max-w-full">
        <Select value={draft.state} onChange={(e) => set('state', e.target.value)} className="max-w-full" data-sr-filter="state">
          <option value="">{t('all.filter.anyState')}</option>
          {SR_LIST_STATES.map((s) => (
            <option key={s} value={s}>
              {t(`state.${s}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('all.filter.store')} className="min-w-0">
        <Input value={draft.store} onChange={(e) => set('store', e.target.value)} maxLength={10} dir="ltr" className="w-28 max-w-full" data-sr-filter="store" />
      </Field>
      <Field label={t('all.filter.item')} className="min-w-0">
        <Input value={draft.item} onChange={(e) => set('item', e.target.value)} maxLength={30} dir="ltr" className="w-36 max-w-full" data-sr-filter="item" />
      </Field>
      <Field label={t('all.filter.minAge')} className="min-w-0">
        <Input
          value={draft.minAgeDays ? String(draft.minAgeDays) : ''}
          onChange={(e) => {
            const n = Number(e.target.value)
            set('minAgeDays', Number.isInteger(n) && n > 0 ? n : 0)
          }}
          inputMode="numeric"
          maxLength={3}
          dir="ltr"
          className="w-20 max-w-full"
          data-sr-filter="minAge"
        />
      </Field>
      <Field label={t('all.filter.overdue')} className="min-w-0 max-w-full">
        <Select value={draft.overdue} onChange={(e) => set('overdue', e.target.value as SrListFilter['overdue'])} className="max-w-full" data-sr-filter="overdue">
          <option value="">{t('all.filter.overdueAny')}</option>
          <option value="yes">{t('all.filter.overdueYes')}</option>
          <option value="no">{t('all.filter.overdueNo')}</option>
        </Select>
      </Field>
      <Button type="submit" data-sr-filter-apply="">
        <Filter className="h-3.5 w-3.5" aria-hidden />
        {t('all.filter.apply')}
      </Button>
      <Button variant="ghost" onClick={() => apply({ store: '', state: '', item: '', minAgeDays: 0, overdue: '' })} data-sr-filter-clear="">
        <X className="h-3.5 w-3.5" aria-hidden />
        {t('all.filter.clear')}
      </Button>
    </form>
  )
}

/** One request: state, wait (overdue in words), store, customer, its open lines' states. The whole card opens it. */
function RequestRow({ request: r, access, lang }: { request: SrRequest; access: SrAccess | undefined; lang: 'en' | 'ar' }) {
  const { t } = useSr()
  const open = r.state === 'Closed' ? r.lines : r.lines.filter((l) => !isFinalLine(l.state))
  return (
    <li className={'min-w-0 rounded-lg border p-3 ' + (r.overdue ? 'border-danger-border' : 'border-border')} data-sr-request={r.requestId} data-sr-overdue={r.overdue ? '' : undefined}>
      <Link to={srRequestHref(r.requestId, lang)} className="flex min-w-0 flex-col gap-1.5" aria-label={t('store.open')}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <RequestBadge request={r} />
          <RequestWaitBadge request={r} />
          <span className="text-xs text-muted-foreground">{t(`kind.${r.kind}`, { defaultValue: r.kind })}</span>
          <span className="text-xs">
            <StorePair request={r} />
          </span>
          <span className="text-xs text-muted-foreground">{t('store.raised', { date: fsi(dayOf(r.raisedTime)) })}</span>
        </div>
        <Customer request={r} access={access} />
        <ul className="flex min-w-0 flex-col gap-1.5">
          {open.map((l) => (
            <li key={l.lineId} className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 text-sm">
              <span className="min-w-0 break-words">
                <LineItem line={l} /> <span className="text-xs text-muted-foreground">{t('line.qty', { qty: fsi(String(l.qty)) })}</span>
              </span>
              <LineState line={l} request={r} />
            </li>
          ))}
        </ul>
        {r.oldNumber && (
          <span className="text-xs text-muted-foreground">
            {t('request.oldNumber')} <Ltr>{r.oldNumber}</Ltr>
          </span>
        )}
      </Link>
    </li>
  )
}

import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ListFilter, Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { WP_ORDER_LIST_STATUSES, type WpOrderListResult, type WpOrderListStatus } from '@/core/models/wasfaty-plus-orders'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Input from '@/core/ui/Input'
import { showsPager } from '@/core/ui/pager'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { wpOrderListQuery } from './api'
import { initialStoreListFilter, storeListProblem, type StoreListFilter } from './store-list'
import WpOrderRows from './WpOrderRows'

const NS = 'wasfaty-plus-orders'

/**
 * **A store's orders** (oms 1073; BackOffice 5053 `POST WasfatyWeb/WpOrders/List`, stories 5–6): a store, a range of
 * created days (at most 31) and a status — every one, or new, allocated, submitted, picked up, cancelled, still active —
 * paged, newest first as the door sends them. A row opens the order in the view the search shares.
 *
 * The filter and the page are page state, never the address (spec 5048 D2). Nothing is read until **List** is pressed.
 */
export default function WpOrderStoreList({ openId, onOpen }: { openId: string | null; onOpen: (orderId: string | null) => void }) {
  const { t } = useTranslation(NS)
  const [listed, setListed] = useState<{ filter: StoreListFilter; page: number } | null>(null)

  const list = useQuery(wpOrderListQuery(listed))

  const onList = (filter: StoreListFilter) => {
    onOpen(null)
    const same = listed !== null && JSON.stringify(listed.filter) === JSON.stringify(filter) && listed.page === 1
    // The same filter would not refetch on its own: ask the door again.
    if (same) void list.refetch()
    else setListed({ filter, page: 1 })
  }

  return (
    <>
      <WpOrderStoreListForm initial={listed?.filter ?? initialStoreListFilter()} busy={list.isFetching} onList={onList} />
      {listed === null ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-list-state="idle">
          {t('storeList.prompt')}
        </p>
      ) : list.status === 'error' ? (
        <div data-list-state="failed">
          <ErrorBanner title={t('storeList.failedTitle')} message={apiErrorMessage(list.error, t('storeList.failedFallback'))} className="p-3" />
        </div>
      ) : !list.data ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status" data-list-state="reading">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('storeList.reading')}
        </p>
      ) : (
        <WpOrderStoreListPage
          page={list.data}
          filter={listed.filter}
          openId={openId}
          onOpen={onOpen}
          busy={list.isFetching}
          onPage={(page) => setListed((was) => (was ? { ...was, page } : was))}
        />
      )}
    </>
  )
}

/** The store list's filter: a store code, the range, a status. A filter the door would refuse is not sent. */
export function WpOrderStoreListForm({ initial, busy, onList }: { initial: StoreListFilter; busy: boolean; onList: (filter: StoreListFilter) => void }) {
  const { t } = useTranslation(NS)
  const [draft, setDraft] = useState(initial)
  const [tried, setTried] = useState(false)
  const problem = storeListProblem(draft)
  const set = <K extends keyof StoreListFilter>(key: K) => (value: StoreListFilter[K]) => setDraft((d) => ({ ...d, [key]: value }))

  function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (problem === null) onList({ ...draft, store: draft.store.trim().toUpperCase() })
  }

  return (
    <form
      role="search"
      aria-label={t('storeList.label')}
      onSubmit={submit}
      className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
      data-testid="wp-orders-store-list"
    >
      <Field label={t('storeList.store')} className="w-36">
        <Input value={draft.store} onChange={(e) => set('store')(e.target.value)} dir="ltr" data-filter="store" />
      </Field>
      <Field label={t('storeList.from')}>
        <Input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => set('from')(e.target.value)} data-filter="from" />
      </Field>
      <Field label={t('storeList.to')}>
        <Input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => set('to')(e.target.value)} data-filter="to" />
      </Field>
      <Field label={t('storeList.statusLabel')} className="w-40">
        <Select value={draft.status} onChange={(e) => set('status')(e.target.value as WpOrderListStatus | '')} data-filter="status">
          <option value="">{t('storeList.status.all')}</option>
          {WP_ORDER_LIST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`storeList.status.${s}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" variant="primary" disabled={busy} data-testid="wp-orders-store-list-submit">
        <ListFilter className="h-3.5 w-3.5" aria-hidden />
        {t('storeList.submit')}
      </Button>
      <p className="basis-full text-xs text-muted-foreground">{t('storeList.hint')}</p>
      {tried && problem !== null && (
        <p className="basis-full text-xs text-destructive" role="alert" data-list-problem={problem}>
          {t(`storeList.problem.${problem}`)}
        </p>
      )}
    </form>
  )
}

/** One page of the list: its count, the rows (each opens its order) and, past one page, the pager. */
export function WpOrderStoreListPage({
  page,
  filter,
  openId,
  onOpen,
  onPage,
  busy,
}: {
  page: WpOrderListResult
  /** The filter the page answers: an empty list names its store and days, so a mistyped store shows. */
  filter: StoreListFilter
  openId: string | null
  onOpen: (orderId: string) => void
  onPage: (page: number) => void
  busy: boolean
}) {
  const { t } = useTranslation(NS)
  if (page.orders.length === 0)
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-list-state="none">
        {t('storeList.none', { store: fsi(filter.store), from: fsi(filter.from), to: fsi(filter.to) })}
      </p>
    )

  const n = page.totalCount
  return (
    <div className="space-y-2" data-list-state="listed">
      <p className="text-xs text-muted-foreground" data-testid="wp-orders-list-count">
        {t('storeList.count', { count: n, n: fsi(formatFigure(n)) })}
      </p>
      <WpOrderRows label={t('storeList.label')} orders={page.orders} openId={openId} onOpen={onOpen} />
      {showsPager(page.totalCount, page.pageSize) && (
        <div data-pager="">
          <GridPager page={page.page} pageSize={page.pageSize} totalMatches={page.totalCount} busy={busy} onPage={onPage} />
        </div>
      )}
    </div>
  )
}

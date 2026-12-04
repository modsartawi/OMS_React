import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { AgGridReact } from 'ag-grid-react'
import { Loader2, Search } from 'lucide-react'

// Side-effect import: registers the AG Grid Community modules in this lazy chunk.
import '@/core/ag-grid-setup'
import { apiErrorMessage } from '@/core/api'
import { OMS_GRID_HEADER_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { canViewPosTransactions } from './access'
import { posTransactionsApi, searchKey } from './api'
import { buildSearchColumns, SEARCH_DEFAULT_COL_DEF, SEARCH_ROW_HEIGHT } from './columns'
import { criteriaFromParams, criteriaToParams, isSameSearch, rangeProblem, searchQuery, type Criteria } from './filter'
import { consolePath } from './paths'
import type { SearchRow } from './wire'
import { matchedAsText } from './words'

/**
 * **POS transactions** (ticket 1013; BackOffice spec 4695, doors 4696 + 4697 `GET PosTransactionConsole`): support pastes
 * whatever the caller gave — a mobile, a receipt, a ZATCA invoice, a delivery or order number, a TransactionId — and the
 * SERVER says which key it matched (the **Matched as** chip). An optional store and from/to narrow it. The criteria live
 * in the URL (`?q=&store=&from=&to=`), so a link reopens the same search; a row opens the console.
 *
 * Every search is audited by the server, so the door is asked only on Search. Read-only. The View grant
 * (`canViewPosTransactions`): the gate hides; the door refuses.
 */
export default function PosTransactionsPage() {
  const { t } = useTranslation('pos-transactions')
  return (
    <ScreenGate can={canViewPosTransactions} ns="pos-transactions" title={t('title')} subtitle={t('subtitle')}>
      <SearchBody />
    </ScreenGate>
  )
}

function SearchBody() {
  const { t } = useTranslation('pos-transactions')
  const navigate = useNavigate()
  const location = useLocation()
  const { query: criteria, update, changedFromOutside } = useUrlQuery(criteriaFromParams, criteriaToParams)

  // The form is a draft; Search writes it to the address. Back or a pasted link moves the draft to the address's.
  const [draft, setDraft] = useState<Criteria>(criteria)
  const [tried, setTried] = useState(false)
  useEffect(() => {
    if (!changedFromOutside()) return
    setDraft(criteria)
  }, [criteria, changedFromOutside])

  const query = searchQuery(criteria)
  const search = useQuery({
    queryKey: query ? searchKey(query) : ['pos-transactions', 'idle'],
    queryFn: () => posTransactionsApi.search(query!),
    enabled: query !== null,
    retry: false,
    // A search is audited at the server: never re-asked behind the person's back.
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  })
  const page = query ? search.data : undefined

  const draftProblem = rangeProblem(draft)
  function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    const next = searchQuery(draft)
    if (next === null) return
    if (isSameSearch(next, query)) {
      void search.refetch()
      return
    }
    update(() => ({ q: draft.q.trim(), store: draft.store.trim().toUpperCase(), from: draft.from, to: draft.to }))
  }

  const columns = useMemo(() => buildSearchColumns(t), [t])
  // The console's Back returns to this very search.
  const open = (row: SearchRow) => navigate(consolePath(row.transactionId), { state: { search: location.search } })

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <form
        role="search"
        aria-label={t('search.label')}
        onSubmit={submit}
        className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
        data-testid="pos-trx-search"
      >
        <Field label={t('search.box')} error={tried && !draft.q.trim() ? t('search.required') : undefined} className="min-w-80 flex-1">
          <Input
            value={draft.q}
            onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
            dir="ltr"
            type="search"
            required
            autoFocus
            className="font-mono"
            data-testid="pos-trx-q"
          />
        </Field>
        <Field label={t('search.store')} className="w-28">
          <Input
            value={draft.store}
            onChange={(e) => setDraft((d) => ({ ...d, store: e.target.value }))}
            placeholder={t('search.storePlaceholder')}
            maxLength={4}
            dir="ltr"
            data-testid="pos-trx-store"
          />
        </Field>
        <Field label={t('search.from')} className="w-40">
          <Input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} dir="ltr" data-testid="pos-trx-from" />
        </Field>
        <Field label={t('search.to')} error={draftProblem === 'reversed' ? t('search.reversed') : undefined} className="w-40">
          <Input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} dir="ltr" data-testid="pos-trx-to" />
        </Field>
        <Button type="submit" variant="primary" disabled={!draft.q.trim() || draftProblem !== null} data-testid="pos-trx-submit">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('search.submit')}
        </Button>
        <p className="basis-full text-xs text-muted-foreground" data-testid="pos-trx-range-hint">
          {t('search.rangeHint')}
        </p>
      </form>

      {query === null ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="pos-trx-prompt">
          {t('list.prompt')}
        </p>
      ) : search.isError ? (
        <ErrorBanner title={t('list.failed')} message={apiErrorMessage(search.error, t('list.failed'))} className="p-3" />
      ) : !page ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('list.reading')}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span data-testid="pos-trx-matched-as">
              <StatusBadge sev={page.matchedAs.length ? 'go' : 'mute'}>{matchedAsText(t, page.matchedAs)}</StatusBadge>
            </span>
            <span data-testid="pos-trx-count">{t('list.count', { count: page.rows.length, n: fsi(formatFigure(page.rows.length)) })}</span>
            {search.isFetching && (
              <span className="flex items-center gap-1" role="status">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                {t('list.reading')}
              </span>
            )}
            {page.rows.length > 0 && <span className="ms-auto">{t('list.openHint')}</span>}
          </div>
          {page.truncated && (
            <p className="text-xs text-attention-800" role="status" data-testid="pos-trx-truncated">
              {t('list.truncated')}
            </p>
          )}
          {page.rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="pos-trx-empty">
              {t('list.empty')}
            </p>
          ) : (
            <div className="min-h-[24rem] flex-1" data-testid="pos-trx-grid">
              <AgGridReact<SearchRow>
                theme={omsGridTheme}
                rowData={page.rows}
                columnDefs={columns}
                defaultColDef={SEARCH_DEFAULT_COL_DEF}
                getRowId={(p) => p.data.transactionId}
                rowHeight={SEARCH_ROW_HEIGHT}
                headerHeight={OMS_GRID_HEADER_HEIGHT}
                suppressHorizontalScroll
                animateRows={false}
                rowClass="cursor-pointer"
                onRowClicked={(e) => e.data && open(e.data)}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}

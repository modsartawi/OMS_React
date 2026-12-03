import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { IsFullWidthRowParams, RowHeightParams } from 'ag-grid-community'
import { Loader2, Search } from 'lucide-react'

// Side-effect import: registers the AG Grid Community modules in this lazy chunk.
import '@/core/ag-grid-setup'
import { apiErrorMessage } from '@/core/api'
import { usePermissions } from '@/core/permissions'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { canViewInsuranceInvoices } from './access'
import { invoicesApi, searchKey } from './api'
import { buildInvoiceColumns, INVOICES_DEFAULT_COL_DEF, ReturnsPanel } from './columns'
import { criteriaFromParams, criteriaToParams, isSameSearch, rangeProblem, searchQuery, type Criteria } from './filter'
import { gridRows, rowHeightOf, toggle, type GridRow } from './grid-rows'
import { finishLink } from './link'
import type { InvoiceRow } from './wire'

/**
 * **Insurance invoices** (ticket 1012; BackOffice spec 4649, door 4650/4651 `GET InsuranceInvoiceLookup`): the insurance
 * team pastes the one key it was handed — an approval number, an authorization ID or a patient ID — and sees every NewPos
 * insurance invoice it names: where it was invoiced, whether it came back, and whether its authorization is undispensed,
 * with a link to the page that finishes it. Read-only; the criteria live in the URL (`?q=&from=&to=`), so a link
 * reopens the same search.
 *
 * The View grant (`canViewInsuranceInvoices`). The gate hides; the door refuses.
 */
export default function InsuranceInvoicesPage() {
  const { t } = useTranslation('insurance-invoices')
  return (
    <ScreenGate can={canViewInsuranceInvoices} ns="insurance-invoices" title={t('title')} subtitle={t('subtitle')}>
      <SearchBody />
    </ScreenGate>
  )
}

function SearchBody() {
  const { t } = useTranslation('insurance-invoices')
  const permissions = usePermissions()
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
    queryKey: query ? searchKey(query) : ['insurance-invoices', 'idle'],
    queryFn: () => invoicesApi.search(query!),
    enabled: query !== null,
    retry: false,
  })
  const page = query ? search.data : undefined

  const draftProblem = rangeProblem(draft)
  function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    const next = searchQuery(draft)
    if (next === null) return
    // The same criteria leave the address as it is, so nothing would refetch: ask the door again.
    if (isSameSearch(next, query)) {
      void search.refetch()
      return
    }
    update(() => ({ q: draft.q.trim(), from: draft.from, to: draft.to }))
  }

  // A new search starts collapsed.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => setExpanded(new Set()), [criteria.q, criteria.from, criteria.to])

  // Stable for the grid's life: the grant is read through a ref (AG Grid rebuilds every cell when columnDefs change).
  const permissionsRef = useRef(permissions)
  permissionsRef.current = permissions
  const linkOf = useCallback((row: InvoiceRow) => finishLink(row, permissionsRef.current), [])
  const onToggle = useCallback((id: string) => setExpanded((s) => toggle(s, id)), [])
  const columns = useMemo(() => buildInvoiceColumns(t, onToggle, linkOf), [t, onToggle, linkOf])
  const rows = useMemo(() => gridRows(page?.rows ?? [], expanded), [page, expanded])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <form
        role="search"
        aria-label={t('search.label')}
        onSubmit={submit}
        className="flex flex-wrap items-end gap-2 rounded-lg border border-border/60 bg-card p-3"
        data-testid="invoices-search"
      >
        <Field label={t('search.box')} error={tried && !draft.q.trim() ? t('search.required') : undefined} className="w-80">
          <Input
            value={draft.q}
            onChange={(e) => setDraft((d) => ({ ...d, q: e.target.value }))}
            dir="ltr"
            type="search"
            required
            autoFocus
            data-testid="invoices-q"
          />
        </Field>
        <Field label={t('search.from')} className="w-40">
          <Input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} dir="ltr" data-testid="invoices-from" />
        </Field>
        <Field label={t('search.to')} error={draftProblem === 'reversed' ? t('search.reversed') : undefined} className="w-40">
          <Input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} dir="ltr" data-testid="invoices-to" />
        </Field>
        <Button type="submit" variant="primary" disabled={!draft.q.trim() || draftProblem !== null} data-testid="invoices-submit">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('search.submit')}
        </Button>
        <p className="basis-full text-xs text-muted-foreground" data-testid="invoices-range-hint">
          {t('search.rangeHint')} {t('search.legacyHint')}
        </p>
      </form>

      {query === null ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="invoices-prompt">
          {t('list.prompt')}
        </p>
      ) : search.isError ? (
        <ErrorBanner title={t('list.failed')} message={apiErrorMessage(search.error, t('list.failed'))} className="p-3" />
      ) : !page ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('list.reading')}
        </p>
      ) : page.rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="invoices-empty">
          {t('list.empty')}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span data-testid="invoices-count">{t('list.count', { count: page.rows.length, n: fsi(formatFigure(page.rows.length)) })}</span>
            {search.isFetching && (
              <span className="flex items-center gap-1" role="status">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                {t('list.reading')}
              </span>
            )}
          </div>
          {page.truncated && (
            <p className="text-xs text-attention-800" role="status" data-testid="invoices-truncated">
              {t('list.truncated')}
            </p>
          )}
          <div className="min-h-[24rem] flex-1" data-testid="invoices-grid">
            <AgGridReact<GridRow>
              theme={omsGridTheme}
              rowData={rows}
              columnDefs={columns}
              defaultColDef={INVOICES_DEFAULT_COL_DEF}
              getRowId={(p) => p.data.id}
              getRowHeight={(p: RowHeightParams<GridRow>) => (p.data ? rowHeightOf(p.data, OMS_GRID_ROW_HEIGHT) : OMS_GRID_ROW_HEIGHT)}
              isFullWidthRow={(p: IsFullWidthRowParams<GridRow>) => p.rowNode.data?.kind === 'returns'}
              fullWidthCellRenderer={(p: { data?: GridRow }) => (p.data ? <ReturnsPanel row={p.data.invoice} t={t} /> : null)}
              headerHeight={OMS_GRID_HEADER_HEIGHT}
              suppressHorizontalScroll
              animateRows={false}
            />
          </div>
        </>
      )}
    </div>
  )
}

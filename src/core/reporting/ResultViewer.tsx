import { useEffect, useId, useMemo, useReducer, useState, type ComponentType } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, ColGroupDef, ICellRendererParams, IDatasource, IGetRowsParams, RowClassParams } from 'ag-grid-community'
import { Link } from 'react-router'
import { FileSpreadsheet, Info, Search } from 'lucide-react'
import '@/core/ag-grid-setup'
import { ApiError, apiErrorCode, apiErrorMessage } from '@/core/api'
import { notify } from '@/core/services/notify'
import { omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import SideSheet from '@/core/ui/SideSheet'
import SideSheetHeader from '@/core/ui/SideSheetHeader'
import { fsi } from '@/core/util/bidi'
import { formatDateTime, formatDay } from '@/core/util/date-format'
import {
  OWNER_DOORS,
  REPORT_CATALOGUE_KEY,
  reportCatalogueApi,
  type ReportColumnSchema,
  type ReportJobDetail,
  type ReportJobTable,
  type ReportTablePage,
  type ReportTableSchema,
  type ReportText,
  type ResultDoors,
} from './api'
import { drillDownAddress } from './drill-down'
import { KeySetFilter, type KeySetParams } from './KeySetFilter'
import { linkFilter, type FilterModel } from './table-link'
import { useUnopenedRuns } from './unopened'
import { useRunDownload } from './use-run-download'

/**
 * **The result viewer** (BackOffice spec 4822, ticket 4831) — one finished report run: the summary table as figure
 * cards (a non-zero difference FILLED, not just bordered), one tab per result table in the report's order with its row
 * count, the cut banner, and an AG Grid **Community infinite row model** over the table-page door (sorting and
 * filtering on the server over every row; column-group bands; frozen keys pinned left; the non-zero tint; pinned
 * **Total** and, while filtered, **Filtered total** rows fed by the door's whole-table and filtered totals). The
 * Parameters side sheet is **closed by default**; Download Excel.
 *
 * In `core/` because My reports & exports (4831) and the audit page (4833) both open results in it: `doors` are the
 * owner's by default, the auditor's on the audit page. The owner's detail door checks the run grant: a user who lost it
 * is told so here, not shown the rows.
 *
 * 🔑 Ticket 4833: each detail read is ONE open in the server's access log (`ReportJobAccess`), so it is read once per
 * open — never refetched on focus, reconnect or staleness. Paging the grid is not an open and logs nothing.
 */
export default function ResultViewer({ jobId, doors = OWNER_DOORS }: { jobId: string; doors?: ResultDoors }) {
  const { t } = useTranslation('report-viewer')
  const markOpened = useUnopenedRuns((s) => s.markOpened)
  const detail = useQuery({ queryKey: doors.key(jobId), queryFn: () => doors.detail(jobId), ...ONE_OPEN })

  useEffect(() => {
    if (detail.data) markOpened(jobId)
  }, [detail.data, jobId, markOpened])

  if (detail.isPending)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t('viewer.loading')}
      </p>
    )
  if (detail.isError) return <ErrorBanner message={openFailure(detail.error, t)} className="p-3" />
  const done = detail.data.job.status === 'Done' && !detail.data.job.fileDeletedTime
  if (!done) return <ErrorBanner message={detail.data.job.fileDeletedTime ? t('viewer.gone') : t('viewer.notReady')} className="p-3" />
  return <ViewerBody detail={detail.data} doors={doors} />
}

/** The detail query's options: read once per open (each read is a logged open on the server) — kept while the page
 * shows it, dropped when it closes, so the next open reads (and is logged) again. */
export const ONE_OPEN = {
  retry: false,
  staleTime: Infinity,
  gcTime: 0,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const

function openFailure(err: unknown, t: (k: string) => string): string {
  const code = apiErrorCode(err)
  if (code === 'RPTJ-00003') return t('viewer.denied')
  if (code === 'RPTJ-00010' || (err instanceof ApiError && err.statusCode === 410)) return t('viewer.gone')
  return apiErrorMessage(err, t('viewer.loadFailed'))
}

type Lang = 'en' | 'ar'
const said = (text: ReportText | null | undefined, lang: Lang) => (text ? (lang === 'ar' ? text.ar || text.en : text.en) : '')
const count = (n: number) => n.toLocaleString('en-US')

/** The summary row's cache entry (its first row, read once). */
export const summaryPageKey = (jobId: string, tableKey: string) => ['reporting', 'summary', jobId, tableKey] as const

export interface GridProps {
  jobId: string
  table: ReportJobTable & { schema: ReportTableSchema }
  /** The doors the pages come through (the owner's by default). */
  doors?: ResultDoors
  /** BackOffice 4919: the row action into the table's drill-down target — only when the user may run the target. */
  drillDown?: GridDrillDown
  /** BackOffice 4920: the column filter the grid opens with (a link from another tab set it); absent for none. */
  filter?: FilterModel
  /** BackOffice 4920: the grid's filter as the user changes it (an empty model when cleared). */
  onFilterChange?: (model: FilterModel) => void
  /** BackOffice 4920: a row click, when the table links inside the result; absent otherwise (rows not clickable). */
  onRowClick?: (row: Record<string, unknown>) => void
}

/** BackOffice 4920: the viewer's tab and each tab's grid filter (kept across tab switches, so a link can set one). */
export interface ViewerState {
  tab: string | undefined
  filters: Record<string, FilterModel>
}

export type ViewerAction =
  | { type: 'tab'; table: string }
  | { type: 'rowClick'; table: string; row: Record<string, unknown> }
  | { type: 'filter'; table: string; model: FilterModel | null }

/**
 * One step of the viewer's state. A row click on a table that declares a link (4920) sets the target tab's filter on the
 * target column to the row's value — keeping that tab's other column filters — and switches to it; a row without the value,
 * or a table without a link, changes nothing. A grid's filter change is kept for its tab; an empty one removes it, so the
 * tab reads every row again.
 */
export function viewerStep(detail: ReportJobDetail, state: ViewerState, action: ViewerAction): ViewerState {
  switch (action.type) {
    case 'tab':
      return { ...state, tab: action.table }
    case 'filter': {
      const filters = { ...state.filters }
      if (action.model && Object.keys(action.model).length > 0) filters[action.table] = action.model
      else delete filters[action.table]
      return { ...state, filters }
    }
    case 'rowClick': {
      const target = linkTarget(detail, action.table)
      const link = target && detail.tables.find((x) => x.key === action.table)?.schema?.link
      const filter = target && link ? linkFilter(link, action.row, target.schema) : null
      if (!target || !filter) return state
      return { tab: target.key, filters: { ...state.filters, [target.key]: { ...state.filters[target.key], ...filter } } }
    }
  }
}

/** The tab a table's link narrows (a drawn, non-summary table of this result), or undefined. */
function linkTarget(detail: ReportJobDetail, table: string): GridProps['table'] | undefined {
  const link = detail.tables.find((x) => x.key === table)?.schema?.link
  if (!link) return undefined
  return detail.tables.find(
    (x): x is GridProps['table'] => x.key === link.targetTable && x.key !== table && x.schema != null && !x.schema.isSummary,
  )
}

/** A drill-down as the grid draws it: the label in the page's language and each row's address (null: no action). */
export interface GridDrillDown {
  label: string
  href: (row: Record<string, unknown>) => string | null
}

/** The drill-down action column's id, after the declared columns. */
export const DRILL_COLUMN = '__drillDown'

/** How long the runnable-reports list is trusted before a new open of a result reads it again. */
const RUNNABLE_STALE_MS = 60_000

export function ViewerBody({
  detail,
  Grid = ResultGrid,
  initialTab,
  initialFilters,
  doors = OWNER_DOORS,
}: {
  detail: ReportJobDetail
  /** The doors the run is read through: the owner's by default, the auditor's on the audit page (ticket 4833). */
  doors?: ResultDoors
  /** The grid; a stub in markup tests (AG Grid draws nothing without a DOM). */
  Grid?: ComponentType<GridProps>
  initialTab?: string
  /** BackOffice 4920: each tab's grid filter at open (markup tests draw a state the viewer stepped to). */
  initialFilters?: Record<string, FilterModel>
}) {
  const { t, i18n } = useTranslation('report-viewer')
  const lang: Lang = i18n.language?.startsWith('ar') ? 'ar' : 'en'
  const job = detail.job
  const drawn = detail.tables.filter((x): x is GridProps['table'] => x.schema != null)
  const summary = drawn.find((x) => x.schema.isSummary)
  const tabs = drawn.filter((x) => !x.schema.isSummary)
  const [state, dispatch] = useReducer((s: ViewerState, a: ViewerAction) => viewerStep(detail, s, a), {
    tab: initialTab ?? tabs[0]?.key,
    filters: initialFilters ?? {},
  })
  const tab = state.tab
  const [paramsOpen, setParamsOpen] = useState(false)
  const download = useRunDownload(doors.file)
  const current = tabs.find((x) => x.key === tab) ?? tabs[0]
  // BackOffice 4919: a drill-down shows only when the catalogue lists its target as runnable by the user. The catalogue
  // is read only when a table declares one, so a result without a drill-down reads nothing new.
  const runnable = useQuery({
    queryKey: REPORT_CATALOGUE_KEY,
    queryFn: () => reportCatalogueApi.catalogue(),
    enabled: tabs.some((x) => x.schema.drillDown),
    staleTime: RUNNABLE_STALE_MS,
    select: (catalogue) => new Set(catalogue.reports.map((r) => r.key)),
  })
  const drill = current?.schema.drillDown
  // BackOffice 4920: the tab the current table's link narrows; its rows are clickable only when there is one.
  const linked = current ? linkTarget(detail, current.key) : undefined
  const drillDown: GridDrillDown | undefined =
    drill && runnable.data?.has(drill.targetReport)
      ? { label: said(drill.label, lang) || t('viewer.drillDown'), href: (row) => drillDownAddress(drill, row) }
      : undefined

  return (
    <div className="flex flex-col gap-3" data-result-viewer={job.jobId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight">
            <bdi>{job.title}</bdi>
          </h1>
          <p className="text-sm text-muted-foreground">
            <Ltr>{job.jobNumber}</Ltr> · <Ltr>{formatDateTime(job.processedTime)}</Ltr>
          </p>
        </div>
        <div className="flex gap-1">
          <Button variant="outlined" onClick={() => setParamsOpen(!paramsOpen)} aria-expanded={paramsOpen} data-params-toggle="">
            <Info className="size-3.5" aria-hidden />
            {t('viewer.parameters')}
          </Button>
          <Button variant="secondary" onClick={() => void download(job)} data-viewer-download="">
            <FileSpreadsheet className="size-3.5" aria-hidden />
            {t('viewer.download')}
          </Button>
        </div>
      </div>

      {summary && <SummaryCards jobId={job.jobId} table={summary.schema} lang={lang} doors={doors} />}

      {tabs.length > 0 && (
        <div className="flex flex-wrap items-end gap-1 border-b border-border/60" role="tablist">
          {tabs.map((x) => {
            const on = x.key === current?.key
            return (
              <Button
                key={x.key}
                variant={on ? 'secondary' : 'ghost'}
                role="tab"
                aria-selected={on}
                onClick={() => dispatch({ type: 'tab', table: x.key })}
                data-result-tab={x.key}
              >
                <bdi>{said(x.schema.title, lang)}</bdi>
                <span className="text-xs text-muted-foreground">
                  <Ltr>{count(x.rowCount)}</Ltr>
                </span>
              </Button>
            )
          })}
        </div>
      )}

      {current?.isCut && (
        <p className="rounded-md border border-attention-border bg-attention-050 p-2 text-xs text-attention-800" role="status" data-cut-banner="">
          {t('viewer.cut', { rows: count(current.rowCount) })}
        </p>
      )}

      {current && linked && (
        <p className="text-xs text-muted-foreground" data-link-hint={linked.key}>
          {t('viewer.linkHint', { table: fsi(said(linked.schema.title, lang)) })}
        </p>
      )}

      {current && (
        <Grid
          key={job.jobId + '/' + current.key}
          jobId={job.jobId}
          table={current}
          doors={doors}
          drillDown={drillDown}
          filter={state.filters[current.key]}
          onFilterChange={(model) => dispatch({ type: 'filter', table: current.key, model })}
          onRowClick={linked ? (row) => dispatch({ type: 'rowClick', table: current.key, row }) : undefined}
        />
      )}

      {paramsOpen && <ParametersSheet detail={detail} onClose={() => setParamsOpen(false)} />}
    </div>
  )
}

function ParametersSheet({ detail, onClose }: { detail: ReportJobDetail; onClose: () => void }) {
  const { t } = useTranslation('report-viewer')
  const titleId = useId()
  return (
    <SideSheet onClose={onClose} width="w-[26rem]" aria-labelledby={titleId} data-params-sheet="">
      <SideSheetHeader
        titleId={titleId}
        eyebrow={<bdi>{detail.job.title}</bdi>}
        title={t('viewer.parametersTitle')}
        closeLabel={t('viewer.parametersClose')}
        onClose={onClose}
      />
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 overflow-y-auto p-4 text-sm">
        {detail.parameters.map((p, i) => (
          <div key={i} className="contents">
            <dt className="text-muted-foreground">
              <bdi>{p.label}</bdi>
            </dt>
            <dd className="font-medium">
              <bdi>{p.value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {detail.access && detail.access.length > 0 && (
        <section className="border-t border-border/60 p-4 text-sm" data-access-log="">
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">{t('viewer.accessTitle')}</h3>
          <ul className="flex flex-col gap-0.5">
            {detail.access.map((a, i) => (
              <li key={i} className="flex flex-wrap gap-x-2" data-access={a.via}>
                <Ltr>{a.userId}</Ltr>
                <span className="text-muted-foreground">{t(`viewer.accessVia.${a.via}`)}</span>
                <Ltr>{formatDateTime(a.accessTime)}</Ltr>
              </li>
            ))}
          </ul>
        </section>
      )}
    </SideSheet>
  )
}

/** A value as the grid and the cards show it: numbers at their scale, days as days. */
export function formatValue(value: unknown, column: ReportColumnSchema): string {
  if (value == null || value === '') return ''
  switch (column.type) {
    case 'Number': {
      const n = Number(value)
      return Number.isFinite(n)
        ? n.toLocaleString('en-US', { minimumFractionDigits: column.scale, maximumFractionDigits: column.scale })
        : String(value)
    }
    case 'Date':
      return formatDay(String(value))
    case 'DateTime':
      return formatDateTime(String(value))
    default:
      return String(value)
  }
}

const isNonZero = (value: unknown) => value != null && value !== '' && Number(value) !== 0

function SummaryCards({ jobId, table, lang, doors }: { jobId: string; table: ReportTableSchema; lang: Lang; doors: ResultDoors }) {
  const { t } = useTranslation('report-viewer')
  const row = useQuery({
    queryKey: summaryPageKey(jobId, table.key),
    queryFn: () => doors.page(jobId, table.key, { start: 0, end: 1 }),
    staleTime: Infinity,
  })
  const values = row.data?.rows[0] ?? {}
  return (
    <section aria-label={t('viewer.summary')} className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2" data-summary={table.key}>
      {table.columns.map((c) => {
        const hot = c.highlightNonZero && isNonZero(values[c.key])
        return (
          <div
            key={c.key}
            data-summary-card={c.key}
            data-hot={hot ? 'true' : 'false'}
            className={'rounded-lg border p-3 ' + (hot ? 'border-attention-border bg-attention-050' : 'border-border/60 bg-card')}
          >
            <div className="text-xs text-muted-foreground">
              <bdi>{said(c.header, lang)}</bdi>
            </div>
            <div className={'mt-1 font-mono text-lg font-semibold' + (hot ? ' text-attention-800' : '')}>
              <Ltr>{formatValue(values[c.key], c)}</Ltr>
            </div>
          </div>
        )
      })}
    </section>
  )
}

/**
 * The pinned bottom rows: the whole table's **Total** under the server's label ("Total (of these rows)" for a cut table),
 * and above it, while a filter is on, the **Filtered total** — both straight from the door, never summed in the browser.
 * The label sits in the first column without a total.
 */
export function pinnedTotals(schema: ReportTableSchema, page: ReportTablePage, filteredLabel: string): Record<string, unknown>[] {
  const labelColumn = schema.columns.find((c) => c.total !== 'sum')?.key
  const sums = schema.columns.filter((c) => c.total === 'sum')
  const row = (label: string, totals: Record<string, number>) => {
    const r: Record<string, unknown> = {}
    if (labelColumn) r[labelColumn] = label
    for (const c of sums) r[c.key] = totals[c.key] ?? 0
    return r
  }
  const rows: Record<string, unknown>[] = []
  if (page.filteredTotals) rows.push(row(filteredLabel, page.filteredTotals))
  rows.push(row(page.totalLabel, page.totals))
  return rows
}

const TEXT_FILTER = { filterOptions: ['contains', 'equals', 'startsWith'], maxNumConditions: 1 }
const RANGE_FILTER = { filterOptions: ['inRange', 'equals', 'greaterThanOrEqual', 'lessThanOrEqual'], maxNumConditions: 1 }

/** A key column's values for the set filter: their cache entry and their read (the viewer's door set). */
export type KeyValues = (column: string) => { key: readonly unknown[]; load: KeySetParams['loadValues'] }

/** BackOffice 4919: a row's drill-down link (none on the pinned total rows, or when the row lacks a mapped value). */
function DrillDownCell(p: ICellRendererParams & { drill: GridDrillDown }) {
  if (p.node?.rowPinned || !p.data) return null
  const to = p.drill.href(p.data as Record<string, unknown>)
  if (!to) return null
  return (
    <Link to={to} className="text-primary underline-offset-2 hover:underline" data-drill-down="">
      <bdi>{p.drill.label}</bdi>
    </Link>
  )
}

/**
 * The table's columns: column-group bands over consecutive columns of one group; the frozen keys pinned left. A Text key
 * column filters by a list of its values (`keyValues`, the distinct-values door); the rest by text / number / date range.
 * With a `drill` (4919), one more column after the declared ones carries each row's drill-down link.
 */
export function gridColumns(
  schema: ReportTableSchema,
  lang: Lang,
  keyValues?: KeyValues,
  drill?: GridDrillDown,
): (ColDef | ColGroupDef)[] {
  const filterOf = (c: ReportColumnSchema, i: number): Pick<ColDef, 'filter' | 'filterParams'> => {
    if (keyValues && c.type === 'Text' && i < schema.frozen) {
      const values = keyValues(c.key)
      const params: KeySetParams = { valuesKey: values.key, loadValues: values.load }
      return { filter: KeySetFilter, filterParams: params }
    }
    return {
      filter: c.type === 'Number' ? 'agNumberColumnFilter' : c.type === 'Text' ? 'agTextColumnFilter' : 'agDateColumnFilter',
      filterParams: c.type === 'Text' ? TEXT_FILTER : RANGE_FILTER,
    }
  }
  const leaf = (c: ReportColumnSchema, i: number): ColDef => ({
    colId: c.key,
    field: c.key,
    headerName: said(c.header, lang),
    pinned: i < schema.frozen ? 'left' : undefined,
    ...filterOf(c, i),
    type: c.type === 'Number' ? 'rightAligned' : undefined,
    minWidth: c.type === 'Text' ? 110 : 130,
    // The pinned rows' label sits in a typed column: shown as it is.
    valueFormatter: (p) => (p.node?.rowPinned && c.total !== 'sum' ? String(p.value ?? '') : formatValue(p.value, c)),
    cellClass: c.highlightNonZero
      ? (p) => (!p.node?.rowPinned && isNonZero(p.value) ? 'bg-attention-050 font-semibold text-attention-800' : undefined)
      : undefined,
  })
  const out: (ColDef | ColGroupDef)[] = []
  let band: { key: string; def: ColGroupDef } | null = null
  schema.columns.forEach((c, i) => {
    if (!c.group) {
      band = null
      out.push(leaf(c, i))
      return
    }
    if (band && band.key === c.group.en) {
      band.def.children.push(leaf(c, i))
      return
    }
    band = { key: c.group.en, def: { groupId: 'band-' + i, headerName: said(c.group, lang), children: [leaf(c, i)] } }
    out.push(band.def)
  })
  if (drill)
    out.push({
      colId: DRILL_COLUMN,
      headerName: '',
      pinned: 'right',
      width: 120,
      sortable: false,
      filter: false,
      resizable: false,
      cellRenderer: DrillDownCell,
      cellRendererParams: { drill },
    })
  return out
}

const pinnedRowClass = (p: RowClassParams) => (p.node.rowPinned ? 'bg-muted font-semibold' : undefined)
/** BackOffice 4920: a table whose rows narrow another tab shows them as clickable. */
const clickableRowClass = (p: RowClassParams) => (p.node.rowPinned ? 'bg-muted font-semibold' : 'cursor-pointer')

/** One table on the infinite row model: every page, sort and filter is the server's. */
export function ResultGrid({ jobId, table, doors = OWNER_DOORS, drillDown, filter, onFilterChange, onRowClick }: GridProps) {
  const { t, i18n } = useTranslation('report-viewer')
  const lang: Lang = i18n.language?.startsWith('ar') ? 'ar' : 'en'
  const [pinned, setPinned] = useState<Record<string, unknown>[]>([])
  // BackOffice 4920: the filter the grid opens with (a link set it), applied before the first page is read.
  const [initialState] = useState(() => (filter ? { filter: { filterModel: filter } } : undefined))
  const schema = table.schema
  const columnDefs = useMemo(
    () =>
      gridColumns(
        schema,
        lang,
        (column) => ({
          key: [...doors.key(jobId), 'values', table.key, column],
          load: () => doors.values(jobId, table.key, column),
        }),
        drillDown,
      ),
    [schema, lang, doors, jobId, table.key, drillDown],
  )
  const defaultColDef = useMemo<ColDef>(() => ({ ...OMS_GRID_BASE_COL_DEF, sortable: true, resizable: true }), [])

  const datasource = useMemo<IDatasource>(
    () => ({
      getRows: (p: IGetRowsParams) => {
        doors
          .page(jobId, table.key, {
            start: p.startRow,
            end: p.endRow,
            sort: p.sortModel,
            filter: p.filterModel as Record<string, unknown>,
          })
          .then((page) => {
            p.successCallback(page.rows, page.filteredCount ?? page.totalCount)
            setPinned(
              pinnedTotals(schema, page, page.isCut ? t('viewer.filteredTotalCut') : t('viewer.filteredTotal')),
            )
          })
          .catch((err: unknown) => {
            p.failCallback()
            notify.apiError(t('viewer.pageFailed'), err, t('viewer.loadFailed'))
          })
      },
    }),
    [jobId, table.key, schema, t, doors],
  )

  return (
    <div className="flex flex-col gap-1">
      <div className="h-[calc(100vh-20rem)] min-h-72" data-result-grid={table.key}>
        <AgGridReact
          theme={omsGridTheme}
          rowModelType="infinite"
          cacheBlockSize={200}
          datasource={datasource}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          pinnedBottomRowData={pinned}
          getRowClass={onRowClick ? clickableRowClass : pinnedRowClass}
          initialState={initialState}
          onFilterChanged={(e) => onFilterChange?.(e.api.getFilterModel())}
          onRowClicked={(e) => {
            if (onRowClick && !e.node.rowPinned && e.data) onRowClick(e.data as Record<string, unknown>)
          }}
        />
      </div>
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Search className="size-3" aria-hidden />
        {t('viewer.serverSide')}
      </p>
    </div>
  )
}

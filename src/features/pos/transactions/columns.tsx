import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { TFunction } from 'i18next'
import { ShieldCheck } from 'lucide-react'

import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import type { SearchRow } from './wire'
import { formatAmount, isReturnKind, kindSev, kindText, originText, returnedSev, returnedText, stateSev, stateText } from './words'

/**
 * The POS transaction search grid's columns (ticket 1013, BackOffice spec 4695), in the ticket's order. Every column FLEXES
 * from a minimum, and the minimums sum to 860 px — inside the grid's 934 px on a 1024-wide screen with the rail collapsed
 * (1024 - 56 - 32 - 2); a badge column's minimum fits its longest badge — so the eleven facts, kind over state and mobile
 * over origin in two-line cells (the ticket's pairs), fit in nine columns with no sideways scroll (the grid also suppresses it). Nothing sorts or filters client-side: the list is the
 * server's newest-first, capped at 500 — a client sort of a capped list would reorder a slice and read as the whole.
 */
export const COLUMN_IDS = ['store', 'receipt', 'date', 'kindState', 'mobileOrigin', 'items', 'total', 'returned', 'insurance'] as const
export type ColumnId = (typeof COLUMN_IDS)[number]

/** Two lines a row: kind over state, mobile over origin. */
export const SEARCH_ROW_HEIGHT = 50

export const SEARCH_DEFAULT_COL_DEF: ColDef<SearchRow> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: false,
  filter: false,
  resizable: true,
  suppressMovable: true,
  wrapHeaderText: true,
  autoHeaderHeight: true,
  cellDataType: false,
}

type P = ICellRendererParams<SearchRow>

/** A machine value, isolated, one line; a value longer than its column trims, its tooltip carries the whole. */
const machine = (read: (row: SearchRow) => string) => (p: P) => {
  const v = p.data ? read(p.data) : ''
  if (!v) return null
  return (
    <span className="block truncate" title={fsi(v)}>
      <Ltr>{v}</Ltr>
    </span>
  )
}

export function buildSearchColumns(t: TFunction): ColDef<SearchRow>[] {
  const col = (id: ColumnId, minWidth: number, flex: number, rest: Partial<ColDef<SearchRow>>): ColDef<SearchRow> => ({
    colId: id,
    headerName: t(`col.${id}`),
    headerTooltip: t(`col.${id}`),
    minWidth,
    flex,
    ...rest,
  })
  const end = { cellClass: 'text-end tabular-nums', headerClass: 'ag-right-aligned-header' }
  return [
    col('store', 52, 0.4, { cellRenderer: machine((r) => r.storeId) }),
    col('receipt', 136, 1.2, { cellRenderer: machine((r) => r.receiptNumber), cellClass: 'font-mono' }),
    col('date', 124, 0.9, { cellRenderer: machine((r) => formatDateTime(r.completedAt ?? r.openedAt)) }),
    // Kind over state, one cell: the ticket's pairs (kind, state; mobile, origin) keep eleven facts in nine columns.
    col('kindState', 132, 1, {
      cellRenderer: (p: P) =>
        p.data ? (
          <span className="flex flex-col items-start gap-0.5 py-1 leading-tight">
            <StatusBadge sev={kindSev(p.data.kind)}>{kindText(t, p.data.kind)}</StatusBadge>
            <StatusBadge sev={stateSev(p.data.state)}>{stateText(t, p.data.state)}</StatusBadge>
          </span>
        ) : null,
    }),
    col('mobileOrigin', 108, 1, {
      cellRenderer: (p: P) =>
        p.data ? (
          <span className="flex min-w-0 flex-col py-1 leading-tight">
            <span className="block truncate" title={fsi(p.data.mobile ?? '')}>
              <Ltr>{p.data.mobile ?? ''}</Ltr>
            </span>
            <span className="truncate text-xs text-muted-foreground">{originText(t, p.data.origin)}</span>
          </span>
        ) : null,
    }),
    col('items', 56, 0.4, { valueGetter: (p) => p.data?.itemCount, ...end }),
    col('total', 80, 0.8, { cellRenderer: machine((r) => formatAmount(r.grandTotal, r.currency)), ...end }),
    // A return (or an exchange's return leg) is not itself returned: blank, not "No".
    col('returned', 84, 0.7, {
      cellRenderer: (p: P) =>
        p.data && p.data.returned && !isReturnKind(p.data.kind) ? <StatusBadge sev={returnedSev(p.data.returned)}>{returnedText(t, p.data.returned)}</StatusBadge> : null,
    }),
    col('insurance', 88, 0.6, {
      cellRenderer: (p: P) =>
        p.data?.insured ? (
          <StatusBadge sev="go">
            <ShieldCheck className="me-1 h-3 w-3" aria-hidden />
            {t('insured')}
          </StatusBadge>
        ) : null,
    }),
  ]
}

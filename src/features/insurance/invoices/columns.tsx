import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import type { TFunction } from 'i18next'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'

import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import IconButton from '@/core/ui/IconButton'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { formatDateTime, formatDay } from '@/core/util/date-format'
import { formatMoney } from '@/core/util/number-format'
import type { GridRow } from './grid-rows'
import type { FinishLink } from './link'
import type { InvoiceRow } from './wire'
import { returnedSev, returnedText, stateSev, stateText, undispenseSev, undispenseText } from './words'

/**
 * The insurance invoices grid's columns (ticket 1012, BackOffice spec 4649), in the ticket's order. Every column FLEXES
 * from a minimum, and the minimums sum to 924 px — the grid's width on a 1024-wide screen with the rail collapsed — so
 * the twelve fit with no sideways scroll (the grid also suppresses it). A badge column's minimum fits its longest badge; a
 * machine value trims with an ellipsis and a tooltip on a narrow screen, and reads whole from ~1280. Nothing sorts or
 * filters client-side: the list is the server's newest-first, capped at 500 — a client sort of a capped list would reorder
 * a slice and read as the whole.
 */
export const COLUMN_IDS = ['store', 'receipt', 'date', 'state', 'payer', 'claimType', 'approval', 'authId', 'patient', 'total', 'returned', 'undispense'] as const
export type ColumnId = (typeof COLUMN_IDS)[number]

export const INVOICES_DEFAULT_COL_DEF: ColDef<GridRow> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: false,
  filter: false,
  resizable: true,
  suppressMovable: true,
  // A two-word header (Claim type, Approval no.) wraps rather than widening its column past its values.
  wrapHeaderText: true,
  autoHeaderHeight: true,
  cellDataType: false,
}

const invoiceOf = (p: ICellRendererParams<GridRow>): InvoiceRow | null => (p.data?.kind === 'invoice' ? p.data.invoice : null)

/**
 * A machine value, isolated, one line: a value longer than its column trims with an ellipsis and its tooltip carries the
 * whole (`title`, a string sink, so `fsi`). Blank renders nothing.
 */
const machine = (read: (row: InvoiceRow) => string, whole?: (row: InvoiceRow) => string) => (p: ICellRendererParams<GridRow>) => {
  const row = invoiceOf(p)
  const v = row ? read(row) : ''
  if (!row || !v) return null
  return (
    <span className="block truncate" title={fsi(whole ? whole(row) : v)}>
      <Ltr>{v}</Ltr>
    </span>
  )
}

/**
 * 🚩 `onToggle` and `linkOf` must be STABLE for the life of the screen: AG Grid rebuilds every cell when `columnDefs`
 * changes identity. The page reads the grant through a ref behind `linkOf`.
 */
export function buildInvoiceColumns(t: TFunction, onToggle: (id: string) => void, linkOf: (row: InvoiceRow) => FinishLink): ColDef<GridRow>[] {
  const col = (id: ColumnId, minWidth: number, flex: number, rest: Partial<ColDef<GridRow>>): ColDef<GridRow> => ({
    colId: id,
    headerName: t(`col.${id}`),
    headerTooltip: t(`col.${id}`),
    minWidth,
    flex,
    ...rest,
  })
  return [
    col('store', 68, 0.8, {
      cellRenderer: (p: ICellRendererParams<GridRow>) => {
        const r = p.data
        if (!r || r.kind !== 'invoice') return null
        return (
          <span className="flex items-center gap-1">
            {r.expandable ? (
              <IconButton
                size="compact"
                label={r.expanded ? t('returns.collapse') : t('returns.expand')}
                aria-expanded={r.expanded}
                onClick={() => onToggle(r.id)}
                data-testid="invoices-expand"
              >
                {r.expanded ? <ChevronDown className="size-3.5" aria-hidden /> : <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />}
              </IconButton>
            ) : (
              <span className="inline-block w-6" aria-hidden />
            )}
            <Ltr>{r.invoice.storeId}</Ltr>
          </span>
        )
      },
    }),
    col('receipt', 76, 1.4, { cellRenderer: machine((r) => r.receiptNumber) }),
    // The day; the time is in its tooltip (the completed time, else the opened one).
    col('date', 92, 1, { cellRenderer: machine((r) => formatDay(r.completedAt ?? r.openedAt), (r) => formatDateTime(r.completedAt ?? r.openedAt)) }),
    col('state', 100, 1, {
      cellRenderer: (p: ICellRendererParams<GridRow>) => {
        const r = invoiceOf(p)
        return r ? <StatusBadge sev={stateSev(r.state)}>{stateText(t, r.state)}</StatusBadge> : null
      },
    }),
    col('payer', 52, 0.7, { cellRenderer: machine((r) => r.payerCode) }),
    col('claimType', 56, 0.6, { cellRenderer: machine((r) => r.actionType) }),
    col('approval', 72, 1.3, { cellRenderer: machine((r) => r.approvalNumber) }),
    col('authId', 80, 1.2, { cellRenderer: machine((r) => r.authorizationId) }),
    col('patient', 84, 1.1, { cellRenderer: machine((r) => r.patientId) }),
    col('total', 72, 0.8, { type: 'rightAligned', cellRenderer: machine((r) => formatMoney(r.grandTotal)) }),
    col('returned', 72, 0.7, {
      cellRenderer: (p: ICellRendererParams<GridRow>) => {
        const r = invoiceOf(p)
        return r ? <StatusBadge sev={returnedSev(r.returned)}>{returnedText(t, r.returned)}</StatusBadge> : null
      },
    }),
    col('undispense', 100, 1, {
      cellRenderer: (p: ICellRendererParams<GridRow>) => {
        const r = invoiceOf(p)
        if (!r) return null
        const link = linkOf(r)
        // A referral has no authorization of ours, so no undispense state: its link still shows, named for the case.
        const badge =
          r.undispense !== null ? (
            <StatusBadge sev={undispenseSev(r.undispense)}>{undispenseText(t, r.undispense)}</StatusBadge>
          ) : link !== null && r.linkKind === 'referral' ? (
            <StatusBadge sev="go">{t('link.referral')}</StatusBadge>
          ) : null
        if (badge === null) return null
        if (link === null) return badge
        if ('to' in link)
          return (
            <Link to={link.to} title={t('link.open')} className="underline-offset-2 hover:underline" data-testid="invoices-finish-link">
              {badge}
            </Link>
          )
        const hint = link.hint === 'undispense' ? t('link.askNphies', { authId: fsi(link.value) }) : t('link.askReferral', { episode: fsi(link.value) })
        return (
          <span title={hint} data-testid="invoices-finish-hint">
            {badge}
          </span>
        )
      },
    }),
  ]
}

/** The full-width row under an expanded invoice: each of its returns — receipt, store, date and amount. */
export function ReturnsPanel({ row, t }: { row: InvoiceRow; t: TFunction }) {
  return (
    <div className="h-full bg-muted/40 px-10 py-1 text-xs" data-testid="invoices-returns" data-transaction={row.transactionId}>
      <div className="flex h-6 items-center font-medium text-muted-foreground">{t('returns.title')}</div>
      <table className="text-xs">
        <thead className="sr-only">
          <tr>
            <th>{t('returns.receipt')}</th>
            <th>{t('returns.store')}</th>
            <th>{t('returns.date')}</th>
            <th>{t('returns.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {row.returns.map((r) => (
            <tr key={r.transactionId} className="h-[26px]">
              <td className="pe-6" title={t('returns.receipt')}>
                <Ltr>{r.receiptNumber || r.transactionId}</Ltr>
              </td>
              <td className="pe-6" title={t('returns.store')}>
                <Ltr>{r.storeId}</Ltr>
              </td>
              <td className="pe-6" title={t('returns.date')}>
                <Ltr>{formatDateTime(r.completedAt)}</Ltr>
              </td>
              <td className="pe-6 text-end tabular-nums" title={t('returns.amount')}>
                <Ltr>{formatMoney(r.grandTotal)}</Ltr>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

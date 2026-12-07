import type { ColDef, ICellRendererParams } from 'ag-grid-community'
import { CircleDashed } from 'lucide-react'
import type { MaterialStockCell } from '@/core/models/materials'
import { formatNumber } from '@/core/util/number-format'
import { returnPoAwaiting } from './return-po'

/** The labels the Return PO column needs, in the calling feature's own namespace. */
export interface ReturnPoLabels {
  /** The column header. */
  header: string
  /** The marker's tooltip and accessible name: "recorded, not subtracted from ATP yet". */
  notSubtracted: string
}

/**
 * The Return PO cell (BackOffice ticket 4914): the figure as the machine value it is, and — while
 * Stock Visibility only records it (mode Record) — a small "not subtracted yet" marker beside it.
 * The number is isolated (`<bdi dir="auto">`) as the core grid base isolates every plain cell.
 */
function ReturnPoCell({ data, value, notSubtracted }: ICellRendererParams<MaterialStockCell, number> & { notSubtracted: string }) {
  if (!data) return null
  return (
    <span className="inline-flex w-full items-center justify-end gap-1 tabular-nums">
      {returnPoAwaiting(data) && (
        <span role="img" aria-label={notSubtracted} title={notSubtracted} className="text-warning" data-return-po-awaiting="">
          <CircleDashed className="h-3 w-3" aria-hidden />
        </span>
      )}
      <bdi dir="auto">{formatNumber(value)}</bdi>
    </span>
  )
}

/**
 * The Return PO column, placed right after ATP by both stock grids. Its value stays the number
 * (`returnPo`), so the export writes it as a number Excel can total; the marker is the renderer's.
 */
export function returnPoColumn(labels: ReturnPoLabels, width = 110): ColDef<MaterialStockCell> {
  return {
    field: 'returnPo',
    headerName: labels.header,
    width,
    type: 'numericColumn',
    cellClass: 'text-end tabular-nums',
    valueFormatter: ({ value }) => formatNumber(value),
    cellRenderer: ReturnPoCell,
    cellRendererParams: { notSubtracted: labels.notSubtracted },
  }
}

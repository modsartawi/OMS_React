import { AgGridReact } from 'ag-grid-react'
import type { ColDef, GetRowIdParams } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/** The demand-planning pages' read-only grid (oms 1020): the house theme, rows drawn only in view, a fixed height. */
export default function DpGrid<T>({
  rows,
  columns,
  rowId,
  height = 'h-[28rem]',
  marker,
  onRowClicked,
}: {
  rows: T[]
  columns: ColDef<T>[]
  rowId: (row: T) => string
  height?: string
  marker: Record<string, string>
  /** A row picked (oms 1022: an inbound item opens its lines). */
  onRowClicked?: (row: T) => void
}) {
  return (
    <div className={`${height} w-full`} {...marker}>
      <AgGridReact<T>
        theme={omsGridTheme}
        rowData={rows}
        columnDefs={columns}
        defaultColDef={DEFAULT_COL_DEF as ColDef<T>}
        rowHeight={OMS_GRID_ROW_HEIGHT}
        headerHeight={OMS_GRID_HEADER_HEIGHT}
        tooltipShowDelay={500}
        animateRows={false}
        getRowId={(p: GetRowIdParams<T>) => rowId(p.data)}
        onRowClicked={onRowClicked ? (e) => e.data && onRowClicked(e.data) : undefined}
      />
    </div>
  )
}

/** A number as the grids show it: `digits` decimals at most, whole when whole. */
export function num(value: unknown, digits = 0): string {
  return typeof value === 'number' ? String(Math.round(value * 10 ** digits) / 10 ** digits) : ''
}

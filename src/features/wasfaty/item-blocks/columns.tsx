import type { TFunction } from 'i18next'
import type { ColDef } from 'ag-grid-community'
import type { ItemBlockRow } from '@/core/models/wasfaty-item-blocks'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import { formatDateTime } from '@/core/util/date-format'
import type { ExportColumn } from '@/core/wasfaty/export'

/** The item block list's columns (WPF `WasfatyItemBlockInquiry`'s grid): the grid and the Excel file read the same text. */
export const itemBlockColumns = (): readonly ExportColumn<ItemBlockRow>[] => [
  { key: 'storeCode', text: (r) => r.storeCode },
  { key: 'itemNumber', text: (r) => r.itemNumber },
  { key: 'description', text: (r) => r.description },
  { key: 'blockedUser', text: (r) => r.blockedUser },
  { key: 'blockedTime', text: (r) => formatDateTime(r.blockedTime) },
]

export const ITEM_BLOCK_DEFAULT_COL_DEF: ColDef<ItemBlockRow> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  filter: true,
  suppressHeaderMenuButton: true,
}

export function itemBlockColumnDefs(t: TFunction): ColDef<ItemBlockRow>[] {
  return itemBlockColumns().map(
    (c): ColDef<ItemBlockRow> => ({
      colId: c.key,
      headerName: t(`col.${c.key}`),
      valueGetter: (p) => (p.data ? c.text(p.data) : ''),
      ...(c.key === 'description' ? { flex: 1, minWidth: 220 } : { width: c.key === 'blockedTime' ? 170 : 130 }),
    }),
  )
}

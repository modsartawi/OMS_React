import type { TFunction } from 'i18next'
import type { ColDef } from 'ag-grid-community'
import { Link } from 'react-router'
import type { WasfatyErxRow } from '@/core/models/wasfaty-inquiry'
import type { ExportColumn } from '@/core/wasfaty/export'
import { lookupHref } from '@/core/wasfaty/lookup'
import { WASFATY_ERXS_PATH } from '@/core/wasfaty/routes'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import { formatDateTime } from '@/core/util/date-format'

/**
 * The erx list's columns (WPF `WasfatyErxList`'s grid): the grid and the Excel file read the same text. The erx column
 * opens the row's drill-down (`?open=<id>`), so the drill-down is a link anyone can share.
 */
export const erxColumns = (t: TFunction): readonly ExportColumn<WasfatyErxRow>[] => [
  { key: 'id', text: (r) => String(r.id) },
  { key: 'erxId', text: (r) => r.erxId },
  { key: 'reference', text: (r) => r.reference },
  { key: 'patientId', text: (r) => r.patientId },
  { key: 'storeCode', text: (r) => r.storeCode },
  { key: 'staffId', text: (r) => r.staffId },
  { key: 'actionDateTime', text: (r) => formatDateTime(r.actionDateTime) },
  { key: 'statusCode', text: (r) => String(r.statusCode) },
  { key: 'success', text: (r) => t(r.success ? 'value.yes' : 'value.no') },
  { key: 'message', text: (r) => r.message },
]

export const ERX_DEFAULT_COL_DEF: ColDef<WasfatyErxRow> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  filter: true,
  suppressHeaderMenuButton: true,
}

export function erxColumnDefs(t: TFunction, reference: string): ColDef<WasfatyErxRow>[] {
  return erxColumns(t).map((c): ColDef<WasfatyErxRow> => {
    const def: ColDef<WasfatyErxRow> = {
      colId: c.key,
      headerName: t(`col.${c.key}`),
      valueGetter: (p) => (p.data ? c.text(p.data) : ''),
      width: c.key === 'message' ? 260 : 130,
    }
    if (c.key === 'erxId')
      def.cellRenderer = (p: { data?: WasfatyErxRow }) =>
        p.data ? (
          <Link className="text-primary underline-offset-2 hover:underline" to={lookupHref(WASFATY_ERXS_PATH, { ref: reference, open: p.data.id })} data-open-erx={p.data.id}>
            <bdi dir="ltr">{p.data.erxId || String(p.data.id)}</bdi>
          </Link>
        ) : null
    return def
  })
}

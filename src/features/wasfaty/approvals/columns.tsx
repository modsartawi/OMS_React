import type { TFunction } from 'i18next'
import type { ColDef } from 'ag-grid-community'
import { Link } from 'react-router'
import type { WasfatyAprRow } from '@/core/models/wasfaty-inquiry'
import type { ExportColumn } from '@/core/wasfaty/export'
import { lookupHref } from '@/core/wasfaty/lookup'
import { WASFATY_APPROVALS_PATH } from '@/core/wasfaty/routes'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import { formatDateTime } from '@/core/util/date-format'

/**
 * The approval list's columns (WPF `WasfatyAprList`'s grid, without its raw-JSON columns — BackOffice 5011 does not send
 * them): the grid and the Excel file read the same text. The approval column opens the row's drill-down (`?open=<id>`).
 */
export const aprColumns = (t: TFunction): readonly ExportColumn<WasfatyAprRow>[] => {
  const yesNo = (on: boolean) => t(on ? 'value.yes' : 'value.no')
  return [
    { key: 'id', text: (r) => String(r.id) },
    { key: 'aprId', text: (r) => r.aprId },
    { key: 'erxId', text: (r) => r.erxId },
    { key: 'reference', text: (r) => r.reference },
    { key: 'patientId', text: (r) => r.patientId },
    { key: 'storeCode', text: (r) => r.storeCode },
    { key: 'staffId', text: (r) => r.staffId },
    { key: 'actionDateTime', text: (r) => formatDateTime(r.actionDateTime) },
    { key: 'status', text: (r) => r.status },
    { key: 'approved', text: (r) => yesNo(r.approved) },
    { key: 'partially', text: (r) => yesNo(r.partially) },
    { key: 'downloaded', text: (r) => yesNo(r.downloaded) },
    { key: 'downloadedTime', text: (r) => formatDateTime(r.downloadedTime) },
    { key: 'claimSubmission', text: (r) => yesNo(r.claimSubmission) },
    { key: 'cancelled', text: (r) => yesNo(r.cancelled) },
    { key: 'cancelledTime', text: (r) => formatDateTime(r.cancelledTime) },
    { key: 'canDispensed', text: (r) => yesNo(r.canDispensed) },
    { key: 'downloadAttemptCount', text: (r) => String(r.downloadAttemptCount) },
    { key: 'cancelledAttemptCount', text: (r) => String(r.cancelledAttemptCount) },
    { key: 'statusCode', text: (r) => String(r.statusCode) },
    { key: 'message', text: (r) => r.message },
  ]
}

export const APR_DEFAULT_COL_DEF: ColDef<WasfatyAprRow> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  filter: true,
  suppressHeaderMenuButton: true,
}

export function aprColumnDefs(t: TFunction, reference: string): ColDef<WasfatyAprRow>[] {
  return aprColumns(t).map((c): ColDef<WasfatyAprRow> => {
    const def: ColDef<WasfatyAprRow> = {
      colId: c.key,
      headerName: t(`col.${c.key}`),
      valueGetter: (p) => (p.data ? c.text(p.data) : ''),
      width: c.key === 'message' ? 260 : 120,
    }
    if (c.key === 'aprId')
      def.cellRenderer = (p: { data?: WasfatyAprRow }) =>
        p.data ? (
          <Link className="text-primary underline-offset-2 hover:underline" to={lookupHref(WASFATY_APPROVALS_PATH, { ref: reference, open: p.data.id })} data-open-apr={p.data.id}>
            <bdi dir="ltr">{p.data.aprId || String(p.data.id)}</bdi>
          </Link>
        ) : null
    return def
  })
}

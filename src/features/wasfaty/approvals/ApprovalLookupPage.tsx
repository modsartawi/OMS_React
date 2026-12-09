import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import { FileSpreadsheet } from 'lucide-react'
// Side-effect import: registers the AG Grid Community modules in this lazy chunk.
import '@/core/ag-grid-setup'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import Button from '@/core/ui/Button'
import ScreenGate from '@/core/ui/ScreenGate'
import { useUrlQuery } from '@/core/ui/use-url-query'
import { fsi } from '@/core/util/bidi'
import { formatFigure } from '@/core/util/number-format'
import { canLookUpApprovals } from '@/core/wasfaty/access'
import LookupStateNotice from '@/core/wasfaty/LookupStateNotice'
import { lookupFromParams, lookupState, lookupToParams } from '@/core/wasfaty/lookup'
import ReferenceSearch from '@/core/wasfaty/ReferenceSearch'
import { useLookupExport } from '@/core/wasfaty/use-lookup-export'
import type { WasfatyAprRow } from '@/core/models/wasfaty-inquiry'
import { aprsApi, aprsKey } from './api'
import { APR_DEFAULT_COL_DEF, aprColumnDefs, aprColumns } from './columns'
import ApprovalDetail from './ApprovalDetail'

const NS = 'wasfaty-approvals'

/**
 * **Approval look-up** (oms 1066; BackOffice spec 5005, doors 5011 `GET WasfatyWeb/Aprs` + `Aprs/{id}/View`): type a
 * reference and see its approval requests; open one to see the authorization, its activities, the diagnoses and the
 * status — read-only (WPF's stubs are not copied). "Nothing found" and "the Wasfaty service did not answer" are different
 * sentences. The list exports to Excel. The look-up lives in the address (`?ref=&open=`).
 *
 * The WPF `WasfatyAprList` screen's grant (`canLookUpApprovals`). The gate hides; the door refuses.
 */
export default function ApprovalLookupPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canLookUpApprovals} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <ApprovalLookupBody />
    </ScreenGate>
  )
}

function ApprovalLookupBody() {
  const { t } = useTranslation(NS)
  const { query: address, update } = useUrlQuery(lookupFromParams, lookupToParams)
  const ref = address.ref

  const aprs = useQuery({
    queryKey: aprsKey(ref),
    queryFn: () => aprsApi.byReference(ref),
    enabled: ref !== '',
    retry: false,
    // A "did not answer" stays on screen until the operator asks again (Search): no silent re-ask of a service that
    // is down each time the page mounts.
    retryOnMount: false,
  })
  const state = lookupState<WasfatyAprRow>(ref, aprs)

  const onSearch = useCallback(
    (next: string) => {
      // The same reference leaves the address as it is, so nothing would refetch: ask the door again.
      if (next === ref) void aprs.refetch()
      else update(() => ({ ref: next, open: null }))
    },
    [ref, aprs, update],
  )

  const rows = useMemo(() => (state.kind === 'found' ? state.rows : []), [state])
  const opened = address.open !== null ? (rows.find((r) => r.id === address.open) ?? null) : null
  const columns = useMemo(() => aprColumnDefs(t, ref), [t, ref])
  const exportColumns = useMemo(() => aprColumns(t), [t])
  const exporter = useLookupExport(NS, exportColumns, rows, 'wasfaty-approvals')

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <ReferenceSearch ns={NS} reference={ref} onSearch={onSearch} testId="approvals-search" />
      <LookupStateNotice state={state} ns={NS} reference={ref} />
      {state.kind === 'found' && (
        <div className="flex min-h-0 flex-1 flex-col gap-3" data-lookup-state="found">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span data-testid="approvals-count">{t('list.count', { count: rows.length, n: fsi(formatFigure(rows.length)) })}</span>
            <Button variant="secondary" onClick={exporter.onExport} disabled={exporter.disabled} data-testid="approvals-export">
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden />
              {exporter.label}
            </Button>
          </div>
          <div className="min-h-[16rem] flex-1" data-testid="approvals-grid">
            <AgGridReact<WasfatyAprRow>
              theme={omsGridTheme}
              rowData={rows}
              columnDefs={columns}
              defaultColDef={APR_DEFAULT_COL_DEF}
              getRowId={(p) => String(p.data.id)}
              rowHeight={OMS_GRID_ROW_HEIGHT}
              headerHeight={OMS_GRID_HEADER_HEIGHT}
              animateRows={false}
            />
          </div>
          {opened && <ApprovalDetail row={opened} reference={ref} />}
        </div>
      )}
    </div>
  )
}

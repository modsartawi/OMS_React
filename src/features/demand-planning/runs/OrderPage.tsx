import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { ArrowLeft, Download, Loader2, Send } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { RunOrderLine } from '@/core/models/demand-planning'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import { saveBlob } from '@/core/util/download-file'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canRunDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import { exportName, isOpen, showsRelease, units } from './runs'

const NS = 'demand-planning-runs'

const DEFAULT_COL_DEF: ColDef<RunOrderLine> = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/**
 * Demand planning — a run's order (oms 1019, BackOffice ticket 4704): the run's stores with their lines and units, a
 * store's lines with the average sale, stock, reorder point and fill-up level beside each quantity, and the export of
 * the desktop's file. The grid draws only the rows in view, so a store of several hundred lines scrolls as one of ten.
 *
 * Behind `DemandPlanning:03`; Export only with `DemandPlanning:06` (the door checks again).
 */
export default function OrderPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('order.title')} subtitle={t('order.subtitle')}>
      <Order />
    </ScreenGate>
  )
}

function Order() {
  const { t } = useTranslation(NS)
  const { runId = '' } = useParams()
  const permissions = usePermissions()
  const [store, setStore] = useState<string | null>(null)

  const run = useQuery({ queryKey: [...RUNS_KEY, 'one', runId], queryFn: () => runsApi.one(runId), retry: false })
  const stores = useQuery({
    queryKey: [...RUNS_KEY, 'order', runId],
    queryFn: () => runsApi.orderStores(runId),
    retry: false,
    refetchInterval: run.data && isOpen(run.data) ? 5000 : false,
  })
  const chosen = store ?? stores.data?.find((s) => s.lines > 0)?.store ?? null
  // oms 1020: the Release link only for a regular run of a warehouse whose switch is not Off.
  const release = useQuery({
    queryKey: [...RUNS_KEY, 'release', runId],
    queryFn: () => runsApi.release(runId),
    retry: false,
    enabled: run.data?.orderKind === 'regular',
  })

  const exported = useMutation({
    mutationFn: () => runsApi.export(runId),
    onSuccess: (file) => {
      if (!run.data) return
      saveBlob(exportName(file.filename, run.data), file.blob)
      notify.success(t('order.exported'))
    },
  })

  if (run.isError) return <ErrorBanner className="p-2.5" title={t('order.failedTitle')} message={apiErrorMessage(run.error, t('order.failed'))} />
  if (!run.data) return <p className="text-sm text-muted-foreground">{t('order.loading')}</p>
  const r = run.data

  return (
    <div className="flex flex-col gap-3" data-dp-order={runId}>
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/demand-planning/runs" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline">
          <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
          {t('order.back')}
        </Link>
        <h2 className="text-sm font-semibold">
          {t('order.heading', {
            order: fsi(r.orderNumber),
            kind: t(`kind.${r.orderKind}`, { defaultValue: r.orderKind }),
            warehouse: fsi(r.warehouse === '' ? '—' : formatPair(r.warehouse, r.storageLocation)),
          })}
        </h2>
        <div className="ms-auto flex items-center gap-2">
          {isOpen(r) && <span className="text-xs text-muted-foreground">{t('order.stillRunning')}</span>}
          {showsRelease(r, release.data) && (
            <Link
              to={`/demand-planning/runs/${encodeURIComponent(runId)}/release`}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              data-dp-release-link=""
            >
              <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
              {t('order.release')}
            </Link>
          )}
          {canRunDemandPlanning(permissions) && (
            <Button onClick={() => exported.mutate()} disabled={exported.isPending || isOpen(r)} data-dp-export="">
              {exported.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />}
              {t('order.export')}
            </Button>
          )}
        </div>
      </div>
      {exported.isError && (
        <ErrorBanner className="p-2.5" title={t('order.exportFailedTitle')} message={apiErrorMessage(exported.error, t('order.exportFailed'))} />
      )}
      {stores.isError && <ErrorBanner className="p-2.5" title={t('order.failedTitle')} message={apiErrorMessage(stores.error, t('order.failed'))} />}
      <div className="flex min-h-0 gap-3">
        <ul className="flex max-h-[34rem] w-52 shrink-0 flex-col overflow-y-auto rounded-lg border border-border" data-dp-order-stores="">
          {(stores.data ?? []).map((s) => (
            <li key={s.store}>
              <Button
                variant="ghost"
                onClick={() => setStore(s.store)}
                aria-current={chosen === s.store}
                className={`w-full justify-between rounded-none border-b border-border px-2 py-1.5 ${chosen === s.store ? 'bg-primary-050' : ''}`}
                data-dp-order-store={s.store}
              >
                <Ltr>{s.store}</Ltr>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {t('order.storeCounts', { lines: fsi(String(s.lines)), units: fsi(units(s.units)) })}
                </span>
              </Button>
            </li>
          ))}
        </ul>
        <div className="min-w-0 flex-1">{chosen ? <StoreLines runId={runId} store={chosen} /> : <p className="text-sm text-muted-foreground">{t('order.noLines')}</p>}</div>
      </div>
    </div>
  )
}

function StoreLines({ runId, store }: { runId: string; store: string }) {
  const { t } = useTranslation(NS)
  const lines = useQuery({ queryKey: [...RUNS_KEY, 'order', runId, store], queryFn: () => runsApi.orderLines(runId, store), retry: false })
  const columns = useMemo<ColDef<RunOrderLine>[]>(
    () => [
      { field: 'item', headerName: t('order.col.item'), width: 110 },
      { field: 'description', headerName: t('order.col.description'), flex: 1, minWidth: 160, tooltipField: 'description' },
      { field: 'storageLocation', headerName: t('order.col.storageLocation'), width: 130 },
      { field: 'averageSale', headerName: t('order.col.averageSale'), width: 140, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'stock', headerName: t('order.col.stock'), width: 90, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0) },
      { field: 'reorderPoint', headerName: t('order.col.reorderPoint'), width: 120, type: 'numericColumn', valueFormatter: (p) => num(p.value, 2) },
      { field: 'fillUpLevel', headerName: t('order.col.fillUpLevel'), width: 120, type: 'numericColumn', valueFormatter: (p) => num(p.value, 2) },
      { field: 'packageSize', headerName: t('order.col.packageSize'), width: 80, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0) },
      { field: 'quantity', headerName: t('order.col.quantity'), width: 100, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0), sort: 'desc' },
    ],
    [t],
  )
  if (lines.isError) return <ErrorBanner className="p-2.5" title={t('order.failedTitle')} message={apiErrorMessage(lines.error, t('order.failed'))} />
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-muted-foreground">
        {lines.data ? t('order.storeHeading', { store: fsi(store), n: fsi(String(lines.data.length)) }) : t('order.loading')}
      </p>
      <div className="h-[32rem] w-full" data-dp-order-lines={store}>
        <AgGridReact<RunOrderLine>
          theme={omsGridTheme}
          rowData={lines.data ?? []}
          columnDefs={columns}
          defaultColDef={DEFAULT_COL_DEF}
          rowHeight={OMS_GRID_ROW_HEIGHT}
          headerHeight={OMS_GRID_HEADER_HEIGHT}
          tooltipShowDelay={500}
          animateRows={false}
          getRowId={(p) => p.data.item}
        />
      </div>
    </div>
  )
}

function num(value: unknown, digits: number): string {
  return typeof value === 'number' ? value.toFixed(digits).replace(/\.0+$/, '') : ''
}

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
import type { RunOrderLine, RunOrderStore } from '@/core/models/demand-planning'
import { canViewTransfers } from '@/core/demand-planning-transfers'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { saveBlob } from '@/core/util/download-file'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canRunDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import { exportName, isOpen, showsRelease, units } from './runs'
import { countsOpenOrders, linesShown, openOrderColumns, openOrderModeOf } from './open-orders'
import OpenOrdersList from './OpenOrdersList'
import { hasTransfers, transferSources } from './order-transfers'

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
 * oms 1024 (BackOffice 4721): where the warehouse's open-order switch is Shadow or On, a line also shows what is ordered
 * in SAP and not yet issued and the quantity beside the one the file carries, a filter keeps the lines that changes, and
 * the open orders not counted are listed under the grid. Off (or a run before 4721): the page is as it was.
 *
 * oms 1040 (BackOffice 4751): an approved store transfer counts as on its way too, under the same switch. When a line of
 * the store has one, the column **From another store** says how much and which store(s); a store opens its trip on the
 * Proposals page for a reader with the transfers view grant.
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
                className={`w-full justify-between rounded-none border-b border-border px-2 py-1.5 ${chosen === s.store ? 'bg-primary-050' : ''}${shadowUnits(s) ? ' h-auto' : ''}`}
                data-dp-order-store={s.store}
              >
                <Ltr>{s.store}</Ltr>
                {/* oms 1024: on trial, what the order would carry with the open orders subtracted, under its units. */}
                {shadowUnits(s) ? (
                  <span className="flex flex-col items-end text-xs tabular-nums text-muted-foreground">
                    <span>{t('order.storeCounts', { lines: fsi(String(s.lines)), units: fsi(units(s.units)) })}</span>
                    <span data-dp-store-reduced={s.store}>{t('openOrders.storeUnits', { units: fsi(units(s.reducedUnits ?? 0)) })}</span>
                  </span>
                ) : (
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {t('order.storeCounts', { lines: fsi(String(s.lines)), units: fsi(units(s.units)) })}
                  </span>
                )}
              </Button>
            </li>
          ))}
        </ul>
        <div className="min-w-0 flex-1">{chosen ? <StoreLines key={chosen} runId={runId} store={chosen} mode={openOrderModeOf(stores.data, chosen)} /> : <p className="text-sm text-muted-foreground">{t('order.noLines')}</p>}</div>
      </div>
    </div>
  )
}

function StoreLines({ runId, store, mode }: { runId: string; store: string; mode: string }) {
  const { t } = useTranslation(NS)
  // oms 1024: with the warehouse's open-order switch Off (or a run before 4721) nothing below changes the page.
  const counts = countsOpenOrders(mode)
  const [changedOnly, setChangedOnly] = useState(false)
  const lines = useQuery({ queryKey: [...RUNS_KEY, 'order', runId, store], queryFn: () => runsApi.orderLines(runId, store), retry: false })
  const mayOpenTrips = canViewTransfers(usePermissions())
  const transfers = counts && hasTransfers(lines.data ?? [])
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
      {
        field: 'quantity',
        headerName: t(mode === 'Shadow' ? 'order.col.quantityShadow' : mode === 'On' ? 'order.col.quantityOn' : 'order.col.quantity'),
        width: counts ? 150 : 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 0),
        sort: 'desc',
      },
      ...openOrderColumns(mode).map(
        (field): ColDef<RunOrderLine> => ({
          field,
          headerName: t(`order.col.${field}`),
          headerTooltip: t(`order.col.${field}`),
          width: 150,
          type: 'numericColumn',
          valueFormatter: (p) => num(p.value, 0),
        }),
      ),
      ...(transfers
        ? [
            {
              field: 'transferQty',
              headerName: t('orderTransfers.col'),
              headerTooltip: t('orderTransfers.colHint'),
              width: 200,
              type: 'numericColumn',
              cellRenderer: (p: { data?: RunOrderLine }) => {
                const sources = p.data ? transferSources(p.data) : []
                if (!p.data || sources.length === 0) return null
                // The quantity and each store are machine values, each isolated whole (no fsi in a cell).
                return (
                  <span data-dp-transfer-from={p.data.transferFrom}>
                    <Ltr>{num(p.data.transferQty, 0)}</Ltr> {t('orderTransfers.from')}{' '}
                    {sources.map((s, i) => (
                      <span key={s.href + i}>
                        {i > 0 && t('orderTransfers.separator')}
                        {mayOpenTrips ? (
                          <Link to={s.href} className="text-primary underline-offset-2 hover:underline" data-dp-transfer-link="">
                            <Ltr>{s.store}</Ltr>
                          </Link>
                        ) : (
                          <Ltr>{s.store}</Ltr>
                        )}
                      </span>
                    ))}
                  </span>
                )
              },
            } satisfies ColDef<RunOrderLine>,
          ]
        : []),
    ],
    [t, mode, counts, transfers, mayOpenTrips],
  )
  const shown = useMemo(() => linesShown(lines.data ?? [], counts && changedOnly), [lines.data, counts, changedOnly])
  if (lines.isError) return <ErrorBanner className="p-2.5" title={t('order.failedTitle')} message={apiErrorMessage(lines.error, t('order.failed'))} />
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs text-muted-foreground">
        {lines.data ? t('order.storeHeading', { store: fsi(store), n: fsi(String(shown.length)) }) : t('order.loading')}
      </p>
      {counts && (
        <div className="flex flex-wrap items-center gap-2" data-dp-open-mode={mode}>
          <StatusBadge sev={mode === 'On' ? 'go' : 'warn'}>{t(`openOrders.mode.${mode}`)}</StatusBadge>
          <span className="text-xs text-muted-foreground">{t(mode === 'On' ? 'openOrders.fileOn' : 'openOrders.fileShadow')}</span>
          <Chip on={changedOnly} onClick={() => setChangedOnly((v) => !v)} className="ms-auto" data-dp-changed-only="">
            {t('openOrders.changedOnly')}
          </Chip>
        </div>
      )}
      <div className="h-[32rem] w-full" data-dp-order-lines={store}>
        <AgGridReact<RunOrderLine>
          theme={omsGridTheme}
          rowData={shown}
          columnDefs={columns}
          defaultColDef={DEFAULT_COL_DEF}
          rowHeight={OMS_GRID_ROW_HEIGHT}
          headerHeight={OMS_GRID_HEADER_HEIGHT}
          tooltipShowDelay={500}
          animateRows={false}
          getRowId={(p) => p.data.item}
        />
      </div>
      {counts && <OpenOrdersList runId={runId} store={store} />}
    </div>
  )
}

/** oms 1024: on trial, a store whose units would change with the open orders subtracted shows those under its units. */
function shadowUnits(s: RunOrderStore): boolean {
  return s.openOrderMode === 'Shadow' && s.reducedUnits !== undefined && s.reducedUnits !== s.units
}

function num(value: unknown, digits: number): string {
  return typeof value === 'number' ? value.toFixed(digits).replace(/\.0+$/, '') : ''
}

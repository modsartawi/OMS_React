import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { RunOpenOrder } from '@/core/models/demand-planning-open-orders'
import ErrorBanner from '@/core/ui/ErrorBanner'
import { fsi } from '@/core/util/bidi'
import { RUNS_KEY } from './api'
import DpGrid, { num } from './DpGrid'
import { notCountedReason } from './open-orders'
import { openOrdersApi } from './open-orders-api'

const NS = 'demand-planning-runs'

/**
 * oms 1024 (BackOffice 4721): a store's transport orders made in SAP and not yet issued that the run did NOT subtract, each
 * with its reason (SAP made no delivery after the day it was created, or older than the limit), for the planner to check
 * in SAP. `old=true` returns both reasons.
 */
export default function OpenOrdersList({ runId, store, reason = '' }: { runId: string; store: string; reason?: string }) {
  const { t } = useTranslation(NS)
  const lines = useQuery({
    queryKey: [...RUNS_KEY, 'open-orders', runId, store, reason],
    queryFn: () => openOrdersApi.notCounted(runId, store, reason),
    retry: false,
  })
  const columns = useMemo<ColDef<RunOpenOrder>[]>(
    () => [
      // oms 1029: the whole run's list (store '') names each line's store.
      ...(store === '' ? [{ field: 'store', headerName: t('delivery.col.store'), width: 80 } as ColDef<RunOpenOrder>] : []),
      { field: 'item', headerName: t('openOrders.col.item'), width: 110 },
      { field: 'description', headerName: t('openOrders.col.description'), flex: 1, minWidth: 160, tooltipField: 'description' },
      { field: 'document', headerName: t('openOrders.col.document'), width: 140 },
      { field: 'line', headerName: t('openOrders.col.line'), width: 80 },
      { field: 'supplyingPlant', headerName: t('openOrders.col.supplyingPlant'), width: 80 },
      { field: 'createdOn', headerName: t('openOrders.col.createdOn'), width: 120 },
      { field: 'ageDays', headerName: t('openOrders.col.ageDays'), width: 110, type: 'numericColumn', sort: 'desc' },
      { field: 'orderedQty', headerName: t('openOrders.col.orderedQty'), width: 100, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0) },
      { field: 'deliveredQty', headerName: t('openOrders.col.deliveredQty'), width: 110, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0) },
      { field: 'issuedQty', headerName: t('openOrders.col.issuedQty'), width: 100, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0) },
      { field: 'openQty', headerName: t('openOrders.col.openQty'), width: 120, type: 'numericColumn', valueFormatter: (p) => num(p.value, 0) },
      {
        colId: 'reason',
        headerName: t('openOrders.col.reason'),
        width: 220,
        valueGetter: (p) => (p.data ? notCountedReason(p.data) : ''),
        valueFormatter: (p) => (p.value ? t(`openOrders.reason.${p.value}`) : ''),
        tooltipValueGetter: (p) => (p.data ? t(`openOrders.reason.${notCountedReason(p.data)}`, { defaultValue: '' }) : ''),
      },
    ],
    [t, store],
  )
  if (lines.isError) return <ErrorBanner className="p-2.5" title={t('openOrders.listTitle')} message={apiErrorMessage(lines.error, t('openOrders.failed'))} />
  const rows = lines.data ?? []
  return (
    <section className="flex flex-col gap-1.5" data-dp-open-orders={store}>
      <h3 className="text-sm font-semibold">
        {store === '' && reason ? t('openOrders.oldTitle') : t('openOrders.listTitle')}
        {lines.data && <span className="ms-2 text-xs font-normal text-muted-foreground">{t('openOrders.listCount', { n: fsi(String(rows.length)) })}</span>}
      </h3>
      <p className="text-xs text-muted-foreground">{t('openOrders.listNote')}</p>
      {lines.data && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-dp-open-orders-empty="">
          {t('openOrders.listEmpty')}
        </p>
      ) : (
        <DpGrid<RunOpenOrder>
          rows={rows}
          columns={columns}
          rowId={(r) => `${r.store}|${r.document}/${r.line}`}
          height="h-[14rem]"
          marker={{ 'data-dp-open-orders-grid': store }}
        />
      )}
    </section>
  )
}

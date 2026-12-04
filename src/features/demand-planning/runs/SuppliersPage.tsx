import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { SupplierLeadTime } from '@/core/models/demand-planning-supply'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import DpGrid, { num } from './DpGrid'
import { percent } from './runs'
import { SUPPLY_KEY, supplyApi } from './supply-api'
import { dayOf, leadTimeFallback, switchedOff } from './supply'
import SupplyHeader, { useSupplyWarehouse } from './SupplyHeader'

const NS = 'demand-planning-runs'

/**
 * Demand planning — supplier lead times (oms 1022, BackOffice 4718): per warehouse, each supplier's measured lead time in
 * days (order to first receipt), the slower end (80th percentile), the receipts behind it and the share that arrived on
 * SAP's date; slowest first (the server's order). A lead time on fewer than five receipts says which fallback it used.
 *
 * Behind `DemandPlanning:03`. The warehouse picked here is the Inbound page's too.
 */
export default function SuppliersPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('suppliers.title')} subtitle={t('suppliers.subtitle')}>
      <Suppliers />
    </ScreenGate>
  )
}

function Suppliers() {
  const { t } = useTranslation(NS)
  const [warehouse, setWarehouse] = useSupplyWarehouse()
  const answer = useQuery({
    queryKey: [...SUPPLY_KEY, 'lead-times', warehouse],
    queryFn: () => supplyApi.leadTimes(warehouse),
    retry: false,
  })
  const d = answer.data
  const columns = useMemo<ColDef<SupplierLeadTime>[]>(
    () => [
      { field: 'supplier', headerName: t('suppliers.col.supplier'), width: 120 },
      {
        field: 'supplierName',
        headerName: t('suppliers.col.name'),
        flex: 1,
        minWidth: 160,
        tooltipField: 'supplierName',
      },
      {
        field: 'medianDays',
        headerName: t('suppliers.col.median'),
        width: 130,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 1),
      },
      {
        field: 'p80Days',
        headerName: t('suppliers.col.p80'),
        width: 140,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 1),
      },
      {
        field: 'receipts',
        headerName: t('suppliers.col.receipts'),
        width: 100,
        type: 'numericColumn',
      },
      {
        field: 'lines',
        headerName: t('suppliers.col.lines'),
        width: 120,
        type: 'numericColumn',
      },
      {
        field: 'onDateShare',
        headerName: t('suppliers.col.onDate'),
        width: 140,
        type: 'numericColumn',
        valueFormatter: (p) => (typeof p.value === 'number' ? percent(p.value) : ''),
      },
      {
        colId: 'source',
        headerName: t('suppliers.col.source'),
        width: 330,
        valueGetter: (p) => (p.data ? leadTimeFallback(p.data) ?? 'measured' : ''),
        cellRenderer: (p: { value: string; data?: SupplierLeadTime }) =>
          p.value === 'measured' || !p.data ? (
            <span data-dp-lead-source="measured">{t('suppliers.source.measured')}</span>
          ) : (
            // A cell's text carries no fsi() (it reaches Ctrl+C): the days are isolated by a <Trans> slot.
            <span data-dp-lead-source={p.value}>
              <StatusBadge sev="warn">
                <Trans t={t} i18nKey={`suppliers.fallback.${p.value}`} values={{ days: num(p.data.plannedDays, 1) }} components={{ n: <Ltr /> }} />
              </StatusBadge>
            </span>
          ),
      },
      {
        field: 'items',
        headerName: t('suppliers.col.items'),
        width: 80,
        type: 'numericColumn',
      },
    ],
    [t],
  )
  const week = dayOf(d?.week ?? '')
  return (
    <div className="flex flex-col gap-3" data-dp-suppliers="">
      <SupplyHeader
        warehouse={warehouse || d?.warehouse || ''}
        warehouses={d?.warehouses ?? []}
        onWarehouse={setWarehouse}
        stampText={week ? t('suppliers.week', { week: fsi(week) }) : ''}
        builtTime={d?.builtTime ?? ''}
        status={d?.status ?? ''}
        error={d?.error ?? ''}
        other={{ to: '/demand-planning/inbound', labelKey: 'suppliers.toInbound' }}
      />
      <p className="text-xs text-muted-foreground">{t('suppliers.note')}</p>
      {/* A 404 is the page's SupplyAhead switch off on this server: said plainly, never a red failure. */}
      {switchedOff(answer.error) ? (
        <p className="text-sm text-muted-foreground" data-dp-supply-off="">
          {t('supply.off')}
        </p>
      ) : (
        answer.isError && (
          <ErrorBanner className="p-2.5" title={t('supply.failedTitle')} message={apiErrorMessage(answer.error, t('supply.failed'))} />
        )
      )}
      {d && d.suppliers.length === 0 && <p className="text-sm text-muted-foreground">{t('supply.empty')}</p>}
      <DpGrid rows={d?.suppliers ?? []} columns={columns} rowId={(s) => s.supplier} marker={{ 'data-dp-suppliers-grid': '' }} />
    </div>
  )
}

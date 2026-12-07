import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { ComparisonLine } from '@/core/models/demand-planning'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import DpGrid, { num } from './DpGrid'
import MasterDifferences from './MasterDifferences'
import { reasonKey, today } from './runs'
import ShadowDifferences from './ShadowDifferences'

const NS = 'demand-planning-runs'

/**
 * Demand planning — the side-by-side (oms 1020, BackOffice 4709): a warehouse's release of a day beside the transport
 * orders the planner created in SAP that day from the same warehouse. Only ours, only theirs, quantity differences, each
 * with our reason; the unexplained first (the server's order). The proof a warehouse goes through in `Shadow`.
 *
 * Below it (oms 1034), a run of the warehouse that day on the new masters beside the desktop's (`MasterDifferences`), and
 * (oms 1049) the shadow differences of the forecast modes, the in-stock average and the shelf minimum (`ShadowDifferences`).
 *
 * Behind `DemandPlanning:03`.
 */
export default function ComparisonPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('comparison.title')} subtitle={t('comparison.subtitle')}>
      <ComparisonView />
    </ScreenGate>
  )
}

function ComparisonView() {
  const { t } = useTranslation(NS)
  const [warehouse, setWarehouse] = useState('')
  const [day, setDay] = useState(() => today())
  const warehouses = useQuery({
    queryKey: [...RUNS_KEY, 'warehouses'],
    queryFn: () => runsApi.warehouses(),
    retry: false,
  })
  const chosen = warehouse || warehouses.data?.[0]?.warehouse || ''
  const comparison = useQuery({
    queryKey: [...RUNS_KEY, 'comparison', chosen, day],
    queryFn: () => runsApi.comparison(chosen, day),
    enabled: chosen !== '',
    retry: false,
  })
  const columns = useMemo<ColDef<ComparisonLine>[]>(
    () => [
      {
        field: 'explained',
        headerName: t('comparison.col.explained'),
        width: 130,
        cellRenderer: (p: { value: boolean }) => (
          <StatusBadge sev={p.value ? 'ok' : 'warn'}>{p.value ? t('comparison.explained') : t('comparison.unexplained')}</StatusBadge>
        ),
      },
      {
        field: 'kind',
        headerName: t('comparison.col.kind'),
        width: 190,
        valueFormatter: (p) =>
          t(`comparison.kind.${p.value}`, {
            defaultValue: String(p.value ?? ''),
          }),
      },
      { field: 'store', headerName: t('comparison.col.store'), width: 100 },
      { field: 'item', headerName: t('comparison.col.item'), width: 110 },
      {
        field: 'ourQty',
        headerName: t('comparison.col.ours'),
        width: 100,
        type: 'numericColumn',
      },
      {
        field: 'theirQty',
        headerName: t('comparison.col.theirs'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 3),
      },
      {
        field: 'reason',
        headerName: t('comparison.col.reason'),
        flex: 1,
        minWidth: 220,
        valueFormatter: (p) => (p.value === 'NotInOurRun' ? t('comparison.notInOurRun') : p.value ? t(reasonKey(String(p.value))) : ''),
      },
      {
        field: 'sapDocuments',
        headerName: t('comparison.col.sap'),
        width: 200,
        tooltipField: 'sapDocuments',
      },
    ],
    [t],
  )
  const c = comparison.data
  return (
    <div className="flex flex-col gap-3" data-dp-comparison="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('comparison.warehouse')}>
          <Select value={chosen} onChange={(e) => setWarehouse(e.target.value)} data-dp-comparison-warehouse="">
            {(warehouses.data ?? []).map((w) => (
              <option key={w.warehouse} value={w.warehouse}>
                {w.warehouse}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('comparison.day')}>
          <Input
            type="date"
            value={day}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            className="w-fit"
            data-dp-comparison-day=""
          />
        </Field>
      </div>
      {comparison.isError && (
        <ErrorBanner
          className="p-2.5"
          title={t('comparison.failedTitle')}
          message={apiErrorMessage(comparison.error, t('comparison.failed'))}
        />
      )}
      {c && (
        <p className="text-sm" data-dp-comparison-totals="">
          {t('comparison.totals', {
            ours: fsi(String(c.ourLines)),
            theirs: fsi(String(c.theirLines)),
            same: fsi(String(c.same)),
            onlyOurs: fsi(String(c.onlyOurs)),
            onlyTheirs: fsi(String(c.onlyTheirs)),
            qty: fsi(String(c.quantityDifferences)),
            unexplained: fsi(String(c.unexplained)),
          })}
        </p>
      )}
      <DpGrid
        rows={c?.lines ?? []}
        columns={columns}
        rowId={(l) => `${l.kind}|${l.store}|${l.item}`}
        marker={{ 'data-dp-comparison-lines': '' }}
      />
      {chosen && <MasterDifferences key={`${chosen}|${day}`} warehouse={chosen} day={day} released={c?.runId ?? ''} />}
      {chosen && <ShadowDifferences warehouse={chosen} day={day} />}
    </div>
  )
}

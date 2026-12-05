import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { UnmetDay, UnmetItem, UnmetLine } from '@/core/models/demand-planning'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import ScreenGate from '@/core/ui/ScreenGate'
import { fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import DeliverySection from './DeliverySection'
import DpGrid, { num } from './DpGrid'
import { daysBefore, reasonKey } from './runs'
import { typeView } from './order-types'
import { OrderTypeFilter, orderTypeColumns, useOrderTypeFilter } from './OrderTypeFilter'
import { deliveryQuery, unmetQuery } from './today'

const NS = 'demand-planning-runs'

/**
 * Demand planning — unmet demand (oms 1020, BackOffice 4710): the order lines calculated and not sent, by warehouse and
 * day (lines, units, value), the items with the most and the stores they hurt, and the lines another warehouse held the
 * stock for. A line is judged two days after its day, so the default week ends the day before yesterday. Oms 1021 (BackOffice
 * 4720 / 4723) adds where the sent lines got to and the expected date of every unsent or undelivered line (`DeliverySection`).
 *
 * Behind `DemandPlanning:03`.
 */
export default function UnmetPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('unmet.title')} subtitle={t('unmet.subtitle')}>
      <Unmet />
    </ScreenGate>
  )
}

function Unmet() {
  const { t } = useTranslation(NS)
  // oms 1029: Today opens this page on its count's own filters (`?from=&to=&warehouse=`, and `&day=&state=` for the lines).
  const [params] = useSearchParams()
  const [opened] = useState(() => ({ summary: unmetQuery(params.toString()), lines: deliveryQuery(params.toString()) }))
  const [from, setFrom] = useState(() => opened.summary.from ?? daysBefore(8))
  const [to, setTo] = useState(() => opened.summary.to ?? daysBefore(2))
  const [warehouse, setWarehouse] = useState(opened.summary.warehouse ?? '')
  const query = { from, to, warehouse: warehouse.trim().toUpperCase() }
  const summary = useQuery({
    queryKey: [...RUNS_KEY, 'unmet', query],
    queryFn: () => runsApi.unmet({ ...query, top: 20 }),
    retry: false,
  })
  const other = useQuery({
    queryKey: [...RUNS_KEY, 'unmet-other', query],
    queryFn: () => runsApi.unmetOtherWarehouse({ ...query, page: 1, pageSize: 500 }),
    retry: false,
  })

  const dayColumns = useMemo<ColDef<UnmetDay>[]>(
    () => [
      { field: 'day', headerName: t('unmet.col.day'), width: 120 },
      { field: 'warehouse', headerName: t('unmet.col.warehouse'), width: 120 },
      {
        field: 'lines',
        headerName: t('unmet.col.lines'),
        width: 100,
        type: 'numericColumn',
      },
      {
        field: 'units',
        headerName: t('unmet.col.units'),
        width: 110,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
      {
        field: 'value',
        headerName: t('unmet.col.value'),
        width: 130,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 2),
      },
      {
        field: 'otherWarehouseHadStock',
        headerName: t('unmet.col.otherHad'),
        flex: 1,
        minWidth: 220,
        type: 'numericColumn',
      },
    ],
    [t],
  )
  const itemColumns = useMemo<ColDef<UnmetItem>[]>(
    () => [
      { field: 'item', headerName: t('unmet.col.item'), width: 110 },
      {
        field: 'description',
        headerName: t('unmet.col.description'),
        width: 220,
        tooltipField: 'description',
      },
      {
        field: 'stores',
        headerName: t('unmet.col.stores'),
        width: 90,
        type: 'numericColumn',
      },
      {
        field: 'units',
        headerName: t('unmet.col.units'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
      {
        field: 'value',
        headerName: t('unmet.col.value'),
        width: 120,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 2),
      },
      {
        colId: 'topStores',
        headerName: t('unmet.col.topStores'),
        flex: 1,
        minWidth: 260,
        valueGetter: (p) => (p.data?.topStores ?? []).map((s) => `${s.store} (${num(s.units)})`).join(', '),
        tooltipValueGetter: (p) => (p.data?.topStores ?? []).map((s) => `${s.store} ${s.storeName} (${num(s.units)})`).join('\n'),
      },
    ],
    [t],
  )
  // oms 1035 review: the type of every line, and the filter kept between the pages, once the server sends the type (the
  // lines carry none yet); with none in view the grid is as before.
  const [kept, setKept] = useOrderTypeFilter()
  const typedOther = useMemo(() => typeView(other.data ?? [], kept), [other.data, kept])
  const otherColumns = useMemo<ColDef<UnmetLine>[]>(
    () => [
      { field: 'day', headerName: t('unmet.col.day'), width: 120 },
      { field: 'store', headerName: t('unmet.col.store'), width: 100 },
      { field: 'item', headerName: t('unmet.col.item'), width: 110 },
      {
        field: 'description',
        headerName: t('unmet.col.description'),
        flex: 1,
        minWidth: 200,
        tooltipField: 'description',
      },
      ...(typedOther.show ? orderTypeColumns<UnmetLine>(t, (l) => l) : []),
      {
        field: 'qty',
        headerName: t('unmet.col.units'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
      { field: 'warehouse', headerName: t('unmet.col.warehouse'), width: 120 },
      {
        field: 'otherWarehouse',
        headerName: t('unmet.col.heldAt'),
        width: 120,
      },
      {
        field: 'reason',
        headerName: t('unmet.col.reason'),
        width: 240,
        valueFormatter: (p) => (p.value ? t(reasonKey(String(p.value))) : ''),
      },
    ],
    [t, typedOther.show],
  )

  const error = summary.error ?? other.error
  return (
    <div className="flex flex-col gap-3" data-dp-unmet="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('unmet.from')}>
          <Input
            type="date"
            value={from}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
            className="w-fit"
            data-dp-unmet-from=""
          />
        </Field>
        <Field label={t('unmet.to')}>
          <Input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} className="w-fit" data-dp-unmet-to="" />
        </Field>
        <Field label={t('unmet.warehouse')}>
          <Input
            value={warehouse}
            onChange={(e) => setWarehouse(e.target.value)}
            placeholder={t('unmet.allWarehouses')}
            className="w-36"
            data-dp-unmet-warehouse=""
          />
        </Field>
        <p className="text-xs text-muted-foreground">{t('unmet.note')}</p>
      </div>
      {error && <ErrorBanner className="p-2.5" title={t('unmet.failedTitle')} message={apiErrorMessage(error, t('unmet.failed'))} />}
      <section className="flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold">{t('unmet.byDay')}</h3>
        <DpGrid
          rows={summary.data?.days ?? []}
          columns={dayColumns}
          rowId={(d) => `${d.day}|${d.warehouse}`}
          height="h-[16rem]"
          marker={{ 'data-dp-unmet-days': '' }}
        />
      </section>
      <DeliverySection warehouse={query.warehouse} opened={opened.lines} />
      <section className="flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold">{t('unmet.topItems')}</h3>
        <DpGrid
          rows={summary.data?.topItems ?? []}
          columns={itemColumns}
          rowId={(i) => i.item}
          height="h-[20rem]"
          marker={{ 'data-dp-unmet-items': '' }}
        />
      </section>
      <section className="flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold">{t('unmet.otherHad', { n: fsi(String(typedOther.rows.length)) })}</h3>
        {typedOther.show && <OrderTypeFilter value={typedOther.filter} onChange={setKept} />}
        <DpGrid
          rows={typedOther.rows}
          columns={otherColumns}
          rowId={(l) => `${l.day}|${l.store}|${l.item}`}
          height="h-[20rem]"
          marker={{ 'data-dp-unmet-other': '' }}
        />
      </section>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { InboundItem, InboundLine } from '@/core/models/demand-planning-supply'
import ErrorBanner from '@/core/ui/ErrorBanner'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import DpGrid, { num } from './DpGrid'
import { SUPPLY_KEY, supplyApi } from './supply-api'
import { dayOf, itemsOverdueFirst, linesOverdueFirst, switchedOff } from './supply'
import SupplyHeader, { useSupplyWarehouse } from './SupplyHeader'

const NS = 'demand-planning-runs'

/**
 * Demand planning — inbound (oms 1022, BackOffice 4719): a warehouse's open purchase order lines by item, each with SAP's
 * date, our expected date and which rule gave it; the overdue lines on top (longest overdue first), and overdue items
 * first. "Expected", never "promised".
 *
 * Behind `DemandPlanning:03`. The warehouse picked here is the Suppliers page's too.
 */
export default function InboundPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('inbound.title')} subtitle={t('inbound.subtitle')}>
      <Inbound />
    </ScreenGate>
  )
}

const lineId = (l: InboundLine) => `${l.document}|${l.line}`

function Inbound() {
  const { t } = useTranslation(NS)
  const [warehouse, setWarehouse] = useSupplyWarehouse()
  const [picked, setPicked] = useState('')
  const answer = useQuery({
    queryKey: [...SUPPLY_KEY, 'inbound', warehouse],
    queryFn: () => supplyApi.inbound(warehouse),
    retry: false,
  })
  const d = answer.data
  const items = useMemo(() => itemsOverdueFirst(d?.items ?? []), [d])
  const overdue = useMemo(() => linesOverdueFirst(d?.overdue ?? []), [d])
  const item = items.find((i) => i.item === picked)
  const lines = useMemo(() => linesOverdueFirst(item?.lines ?? []), [item])

  const lineColumns = useMemo<ColDef<InboundLine>[]>(
    () => [
      {
        field: 'isOverdue',
        headerName: t('inbound.col.state'),
        width: 100,
        cellRenderer: (p: { value: boolean }) =>
          p.value ? (
            <span data-dp-overdue="">
              <StatusBadge sev="bad">{t('inbound.overdueBadge')}</StatusBadge>
            </span>
          ) : null,
      },
      { field: 'item', headerName: t('inbound.col.item'), width: 90 },
      {
        field: 'itemName',
        headerName: t('inbound.col.name'),
        flex: 1,
        minWidth: 140,
        tooltipField: 'itemName',
      },
      {
        colId: 'document',
        headerName: t('inbound.col.document'),
        width: 140,
        valueGetter: (p) => (p.data ? `${p.data.document}/${p.data.line}` : ''),
      },
      {
        field: 'supplierName',
        headerName: t('inbound.col.supplier'),
        flex: 1,
        minWidth: 140,
        tooltipValueGetter: (p) => (p.data ? fsi(formatPair(p.data.supplier, p.data.supplierName)) : ''),
      },
      { field: 'storageLocation', headerName: t('inbound.col.storageLocation'), width: 90, headerTooltip: t('inbound.col.storageLocation') },
      {
        field: 'openQty',
        headerName: t('inbound.col.openQty'),
        width: 90,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 3),
      },
      {
        field: 'sapDate',
        headerName: t('inbound.col.sapDate'),
        width: 105,
        valueFormatter: (p) => dayOf(String(p.value ?? '')),
      },
      {
        field: 'expectedDate',
        headerName: t('inbound.col.expectedDate'),
        width: 105,
        valueFormatter: (p) => dayOf(String(p.value ?? '')),
      },
      {
        field: 'expectedSource',
        headerName: t('inbound.col.rule'),
        width: 210,
        tooltipValueGetter: (p) => (p.value ? t(`inbound.source.${p.value}`, { defaultValue: String(p.value) }) : ''),
        valueFormatter: (p) => (p.value ? t(`inbound.source.${p.value}`, { defaultValue: String(p.value) }) : ''),
      },
      {
        field: 'overdueFrom',
        headerName: t('inbound.col.overdueFrom'),
        width: 110,
        valueFormatter: (p) => dayOf(String(p.value ?? '')),
      },
    ],
    [t],
  )
  const itemColumns = useMemo<ColDef<InboundItem>[]>(
    () => [
      { field: 'item', headerName: t('inbound.col.item'), width: 110 },
      {
        field: 'itemName',
        headerName: t('inbound.col.name'),
        flex: 1,
        minWidth: 200,
        tooltipField: 'itemName',
      },
      {
        field: 'openQty',
        headerName: t('inbound.col.openQty'),
        width: 120,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 3),
      },
      {
        field: 'nextExpected',
        headerName: t('inbound.col.nextExpected'),
        width: 140,
        valueFormatter: (p) => dayOf(String(p.value ?? '')),
      },
      {
        field: 'overdueQty',
        headerName: t('inbound.col.overdueQty'),
        width: 140,
        type: 'numericColumn',
        cellRenderer: (p: { value: number }) =>
          p.value > 0 ? (
            <span data-dp-overdue="">
              <StatusBadge sev="bad">{num(p.value, 3)}</StatusBadge>
            </span>
          ) : (
            num(p.value, 3)
          ),
      },
    ],
    [t],
  )

  const night = dayOf(d?.night ?? '')
  return (
    <div className="flex flex-col gap-3" data-dp-inbound="">
      <SupplyHeader
        warehouse={warehouse || d?.warehouse || ''}
        warehouses={d?.warehouses ?? []}
        onWarehouse={(w) => {
          setPicked('')
          setWarehouse(w)
        }}
        stampText={night ? t('inbound.night', { night: fsi(night) }) : ''}
        builtTime={d?.builtTime ?? ''}
        status={d?.status ?? ''}
        error={d?.error ?? ''}
        other={{ to: '/demand-planning/suppliers', labelKey: 'inbound.toSuppliers' }}
      />
      <p className="text-xs text-muted-foreground">{t('inbound.note')}</p>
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
      {d && d.items.length === 0 && <p className="text-sm text-muted-foreground">{t('supply.empty')}</p>}
      {overdue.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-sm font-semibold">{t('inbound.overdueTitle', { n: fsi(String(overdue.length)) })}</h3>
          <DpGrid rows={overdue} columns={lineColumns} rowId={lineId} height="h-[14rem]" marker={{ 'data-dp-inbound-overdue': '' }} />
        </section>
      )}
      <section className="flex flex-col gap-1.5">
        <h3 className="text-sm font-semibold">{t('inbound.byItem')}</h3>
        <DpGrid
          rows={items}
          columns={itemColumns}
          rowId={(i) => i.item}
          height="h-[18rem]"
          marker={{ 'data-dp-inbound-items': '' }}
          onRowClicked={(i) => setPicked(i.item)}
        />
      </section>
      <section className="flex flex-col gap-1.5">
        {item ? (
          <>
            <h3 className="text-sm font-semibold">{t('inbound.linesOf', { item: fsi(item.item) })}</h3>
            <DpGrid rows={lines} columns={lineColumns} rowId={lineId} height="h-[16rem]" marker={{ 'data-dp-inbound-lines': '' }} />
          </>
        ) : (
          items.length > 0 && <p className="text-sm text-muted-foreground">{t('inbound.pickItem')}</p>
        )}
      </section>
    </div>
  )
}

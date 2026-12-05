import { useMemo } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Download, Loader2 } from 'lucide-react'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import type { ShortageRow } from '@/core/models/demand-planning-projection'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { saveBlob } from '@/core/util/download-file'
import { canOpenDemandPlanning } from './access'
import DpGrid, { num } from './DpGrid'
import { PROJECTION_KEY, projectionApi } from './projection-api'
import { projectionHref, shortageReturnColumns, shortagesFileName, storesText } from './shortages'
import { dayOf, switchedOff } from './supply'
import SupplyHeader, { useSupplyWarehouse } from './SupplyHeader'

const NS = 'demand-planning-runs'

/**
 * Demand planning — shortages (oms 1023, BackOffice 4724): per warehouse, the items that run out before their next
 * delivery — the day stock ends, the day the next delivery is expected, the days without stock, the stores and units
 * affected — no delivery expected first (the server's order). A row opens its item's 28-day projection. An export carries
 * the same rows. It proposes no quantity to buy.
 *
 * Behind `DemandPlanning:03`. The warehouse picked here is the other supply pages' too.
 */
export default function ShortagesPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('shortages.title')} subtitle={t('shortages.subtitle')}>
      <Shortages />
    </ScreenGate>
  )
}

const rowId = (r: ShortageRow) => `${r.storageLocation}|${r.item}`

function Shortages() {
  const { t } = useTranslation(NS)
  const navigate = useNavigate()
  const [warehouse, setWarehouse] = useSupplyWarehouse()
  const answer = useQuery({
    queryKey: [...PROJECTION_KEY, 'shortages', warehouse],
    queryFn: () => projectionApi.shortages(warehouse),
    retry: false,
  })
  const d = answer.data
  // oms 1052 (BackOffice 4807): the returns coming back from stores, only where the server counts them.
  const returnsOn = d?.returnsOn === true
  // The file is always of the list shown: its warehouse as the server answered it, never '' (the server's first could
  // change between the read and the click).
  const exported = useMutation({
    mutationFn: (list: { warehouse: string; day: string }) =>
      projectionApi.exportShortages(list.warehouse).then((file) => ({ file, list })),
    onSuccess: ({ file, list }) => saveBlob(shortagesFileName(file.filename, list), file.blob),
  })

  const columns = useMemo<ColDef<ShortageRow>[]>(
    () => [
      {
        field: 'item',
        headerName: t('shortages.col.item'),
        width: 100,
        cellClass: 'text-primary underline-offset-2 hover:underline cursor-pointer',
        tooltipValueGetter: (p) => t('shortages.open', { item: fsi(String(p.value ?? '')) }),
      },
      { field: 'itemName', headerName: t('shortages.col.name'), flex: 1, minWidth: 170, tooltipField: 'itemName' },
      { field: 'storageLocation', headerName: t('shortages.col.storageLocation'), width: 90 },
      { field: 'stockToday', headerName: t('shortages.col.stockToday'), width: 105, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'runsOutOn', headerName: t('shortages.col.runsOutOn'), width: 115, valueFormatter: (p) => dayOf(String(p.value ?? '')) },
      {
        field: 'nextDeliveryOn',
        headerName: t('shortages.col.nextDeliveryOn'),
        width: 170,
        headerTooltip: t('shortages.col.nextDeliveryOn'),
        cellRenderer: (p: { data?: ShortageRow }) =>
          p.data?.noDeliveryExpected ? (
            <span data-dp-no-delivery="">
              <StatusBadge sev="bad">{t('shortages.noDelivery')}</StatusBadge>
            </span>
          ) : (
            dayOf(p.data?.nextDeliveryOn ?? '')
          ),
      },
      {
        colId: 'document',
        headerName: t('shortages.col.document'),
        width: 140,
        valueGetter: (p) => (p.data?.nextDocument ? `${p.data.nextDocument}/${p.data.nextLine}` : ''),
      },
      {
        field: 'nextSupplierName',
        headerName: t('shortages.col.supplier'),
        minWidth: 150,
        flex: 1,
        tooltipValueGetter: (p) => (p.data?.nextSupplier ? fsi(formatPair(p.data.nextSupplier, p.data.nextSupplierName)) : ''),
      },
      { field: 'nextQty', headerName: t('shortages.col.nextQty'), width: 105, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'overdueQty', headerName: t('shortages.col.overdueQty'), width: 105, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      // What the stores' issued returns bring (counted, as an arrival), then what is only proposed back (not counted).
      ...shortageReturnColumns({ returnsOn }).map<ColDef<ShortageRow>>((field) => ({
        field,
        headerName: t(`shortages.col.${field}`),
        headerTooltip: t(`shortages.col.${field}Hint`),
        width: field === 'returnQty' ? 125 : 150,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value, 3),
      })),
      { field: 'daysWithoutStock', headerName: t('shortages.col.daysWithoutStock'), width: 125, type: 'numericColumn', headerTooltip: t('shortages.col.daysWithoutStock') },
      { field: 'shortQty', headerName: t('shortages.col.shortQty'), width: 90, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'unitsAffected', headerName: t('shortages.col.unitsAffected'), width: 115, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      {
        colId: 'stores',
        headerName: t('shortages.col.stores'),
        width: 200,
        valueGetter: (p) => (p.data ? storesText(p.data.stores) : ''),
        tooltipValueGetter: (p) => (p.data ? fsi(storesText(p.data.stores)) : ''),
      },
    ],
    [t, returnsOn],
  )

  const day = dayOf(d?.day ?? '')
  const stamp = day
    ? [
        t('shortages.day', { day: fsi(day) }),
        d?.builtBy ? t(`shortages.builtBy.${d.builtBy}`, { release: fsi(d.releaseId), defaultValue: d.builtBy }) : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  return (
    <div className="flex flex-col gap-3" data-dp-shortages="">
      <SupplyHeader
        warehouse={warehouse || d?.warehouse || ''}
        warehouses={d?.warehouses ?? []}
        onWarehouse={setWarehouse}
        stampText={stamp}
        builtTime={d?.builtTime ?? ''}
        status={d?.status ?? ''}
        error={d?.error ?? ''}
        other={{ to: '/demand-planning/inbound', labelKey: 'suppliers.toInbound' }}
      />
      <div className="flex flex-wrap items-start gap-3">
        <p className="min-w-0 flex-1 basis-80 text-xs text-muted-foreground">{t('shortages.note')}</p>
        <Button
          onClick={() => d && exported.mutate({ warehouse: d.warehouse, day: d.day })}
          disabled={!d || !day || exported.isPending}
          data-dp-shortages-export=""
        >
          {exported.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Download className="h-3.5 w-3.5" aria-hidden />}
          {exported.isPending ? t('shortages.exporting') : t('shortages.export')}
        </Button>
      </div>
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
      {exported.isError && (
        <ErrorBanner className="p-2.5" title={t('supply.failedTitle')} message={apiErrorMessage(exported.error, t('shortages.exportFailed'))} />
      )}
      {d && !day && <p className="text-sm text-muted-foreground" data-dp-shortages-none="">{t('shortages.noProjection')}</p>}
      {d && day && d.rows.length === 0 && <p className="text-sm text-muted-foreground">{t('shortages.empty')}</p>}
      <DpGrid
        rows={d?.rows ?? []}
        columns={columns}
        rowId={rowId}
        height="h-[30rem]"
        marker={{ 'data-dp-shortages-grid': '' }}
        onRowClicked={(r) => navigate(projectionHref(r))}
      />
    </div>
  )
}

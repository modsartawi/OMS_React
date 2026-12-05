import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { ApiError, apiErrorMessage } from '@/core/api'
import { LINE_FILTERS, type OutcomeLine } from '@/core/models/demand-planning-delivery'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import { fsi } from '@/core/util/bidi'
import { useDebounced } from '@/core/util/use-debounced'
import { DELIVERY_KEY, deliveryApi } from './delivery-api'
import { deliveryRow, expectedOf, lineCount, type DeliveryRow } from './delivery'
import DpGrid, { num } from './DpGrid'
import { daysBefore, percent } from './runs'
import { typeView } from './order-types'
import { OrderTypeFilter, orderTypeColumns, useOrderTypeFilter } from './OrderTypeFilter'

const NS = 'demand-planning-runs'

/**
 * Unmet demand — the delivery side (oms 1021, BackOffice 4720 / 4723). For one day, per warehouse: the lines sent and where
 * they got to (awaiting, issued, received, issued short, never delivered, not followed yet), the never-delivered share, and
 * unmet demand as the server counts it (never sent + never delivered + the short part of the issued short). Below, the
 * day's lines in a state, each unsent or undelivered one with its EXPECTED date (a forecast) and the purchase order it
 * relies on. `warehouse` is the page's filter; a click on a warehouse row narrows the lines to it.
 */
export default function DeliverySection({
  warehouse,
  opened = null,
}: {
  warehouse: string
  /** oms 1029: the day and state Today's unmet count opened the page on; null = the section's defaults. */
  opened?: { day: string; state: string } | null
}) {
  const { t } = useTranslation(NS)
  const [day, setDay] = useState(() => opened?.day ?? daysBefore(2))
  const [state, setState] = useState<string>(opened?.state ?? 'Unmet')
  const [picked, setPicked] = useState('')
  // A row picked belongs to the page's warehouse filter it was picked under: a new filter forgets it.
  const [pickedUnder, setPickedUnder] = useState(warehouse)
  if (pickedUnder !== warehouse) {
    setPickedUnder(warehouse)
    setPicked('')
  }
  // The page's warehouse box is typed into: the lines are read once the typing stops, not on every keystroke. The totals
  // are one read for the day, narrowed here, so they follow the box at once.
  const settledWarehouse = useDebounced(warehouse, 400)
  const lineWarehouse = settledWarehouse || picked
  const pick = (r: { warehouse: string }) => setPicked((p) => (p === r.warehouse ? '' : r.warehouse))

  const totals = useQuery({
    queryKey: [...DELIVERY_KEY, 'day', day],
    queryFn: () => deliveryApi.day(day),
    retry: false,
  })
  const lines = useQuery({
    queryKey: [...DELIVERY_KEY, 'lines', day, lineWarehouse, state],
    queryFn: () => deliveryApi.lines({ day, warehouse: lineWarehouse, state }),
    retry: false,
  })
  const linesOff = lines.error instanceof ApiError && lines.error.statusCode === 404

  const rows = useMemo(
    () => (totals.data?.warehouses ?? []).filter((w) => !warehouse || w.warehouse === warehouse).map(deliveryRow),
    [totals.data, warehouse],
  )

  const [sentColumns, unmetColumns] = useMemo<[ColDef<DeliveryRow>[], ColDef<DeliveryRow>[]]>(() => {
    const n = (field: keyof DeliveryRow, width = 100, digits = 0): ColDef<DeliveryRow> => ({
      field,
      headerName: t(`delivery.col.${field}`),
      headerTooltip: t(`delivery.col.${field}`),
      width,
      type: 'numericColumn',
      valueFormatter: (p) => num(p.value, digits),
    })
    const warehouseColumn: ColDef<DeliveryRow> = {
      field: 'warehouse',
      headerName: t('delivery.col.warehouse'),
      width: 110,
    }
    const sent: ColDef<DeliveryRow>[] = [
      warehouseColumn,
      n('sent', 90),
      n('awaiting'),
      n('issued', 90),
      n('received', 100),
      n('issuedShort', 110),
      n('notDelivered', 130),
      n('notFollowed', 130),
      {
        field: 'undeliveredShare',
        headerName: t('delivery.col.undeliveredShare'),
        headerTooltip: t('delivery.col.undeliveredShare'),
        width: 190,
        type: 'numericColumn',
        valueFormatter: (p) => `${percent(Number(p.value ?? 0))}%`,
      },
    ]
    // Unmet demand as the server counts it: the never-delivered lines and the short part beside the never-sent ones.
    const unmet: ColDef<DeliveryRow>[] = [
      warehouseColumn,
      n('unmetLines', 110),
      n('notSent', 110),
      n('notDelivered', 130),
      n('issuedShort', 110),
      n('unmetUnits', 110),
      n('notSentUnits', 140),
      n('notDeliveredUnits', 160),
      n('shortUnits', 110),
    ]
    return [sent, unmet]
  }, [t])

  // oms 1035 (BackOffice 4738): while a line of an extra order is in view, its type and its regular and extra parts show,
  // and the order-type filter kept between the pages narrows the lines read; with none, the list is as before.
  const [kept, setKept] = useOrderTypeFilter()
  const typed = useMemo(() => typeView(lines.data?.lines ?? [], kept), [lines.data, kept])

  const lineColumns = useMemo<ColDef<OutcomeLine>[]>(
    () => [
      {
        field: 'store',
        headerName: t('delivery.col.store'),
        width: 80,
        tooltipField: 'storeName',
      },
      { field: 'item', headerName: t('delivery.col.item'), width: 90 },
      {
        field: 'description',
        headerName: t('delivery.col.description'),
        width: 170,
        tooltipField: 'description',
      },
      {
        field: 'warehouse',
        headerName: t('delivery.col.warehouse'),
        width: 90,
      },
      ...(typed.show ? orderTypeColumns<OutcomeLine>(t, (l) => l) : []),
      {
        field: 'qty',
        headerName: t('delivery.col.qty'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
      {
        field: 'outcome',
        headerName: t('delivery.col.outcome'),
        width: 120,
        valueFormatter: (p) => t(`outcome.${String(p.value || 'Pending')}`),
      },
      {
        field: 'sapQty',
        headerName: t('delivery.col.sapQty'),
        width: 110,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
      {
        field: 'deliveryState',
        headerName: t('delivery.col.deliveryState'),
        width: 130,
        valueFormatter: (p) =>
          p.data && (p.data.outcome === 'NotSent' || p.data.outcome === '') ? '' : t(`delivery.state.${String(p.value || 'none')}`),
      },
      {
        field: 'expectedQty',
        headerName: t('delivery.col.expectedQty'),
        width: 90,
        type: 'numericColumn',
        valueFormatter: (p) => (p.value ? num(p.value) : ''),
      },
      {
        colId: 'expected',
        headerName: t('delivery.col.expected'),
        flex: 1,
        minWidth: 260,
        cellRenderer: (p: { data?: OutcomeLine }) => {
          if (!p.data) return null
          const e = expectedOf(p.data)
          if (!e.kind) return null
          // A cell's text carries no fsi() (it reaches Ctrl+C): the date and the PO are isolated by <Trans> slots.
          return (
            <span data-dp-expected={e.kind}>
              {e.kind === 'on' ? (
                <Trans
                  t={t}
                  i18nKey={e.po ? 'delivery.expected.onPo' : 'delivery.expected.on'}
                  values={{ date: e.date, po: e.po }}
                  components={{ d: <Ltr />, po: <Ltr /> }}
                />
              ) : (
                t(e.kind === 'none' ? 'delivery.expected.none' : 'delivery.expected.notCovered')
              )}
              {p.data.isExpectedClosed && <span className="text-muted-foreground"> · {t('delivery.expected.closed')}</span>}
            </span>
          )
        },
      },
      {
        field: 'issuedQty',
        headerName: t('delivery.col.issuedQty'),
        width: 90,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
      {
        field: 'receivedQty',
        headerName: t('delivery.col.receivedQty'),
        width: 100,
        type: 'numericColumn',
        valueFormatter: (p) => num(p.value),
      },
    ],
    [t, typed.show],
  )

  const page = lines.data
  // oms 1035 review: the heading counts what the grid shows — the lines of the type kept, else the server's total.
  const count = lineCount({ total: page?.total ?? 0, read: page?.lines.length ?? 0 }, typed.rows.length, typed.filter)
  return (
    <section className="flex flex-col gap-1.5" data-dp-delivery="">
      <h3 className="text-sm font-semibold">{t('delivery.title')}</h3>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('delivery.day')}>
          <Input
            type="date"
            value={day}
            onChange={(e) => e.target.value && setDay(e.target.value)}
            className="w-fit"
            data-dp-delivery-day=""
          />
        </Field>
        {totals.data?.nightStatus ? (
          <p className="text-xs text-muted-foreground" data-dp-delivery-night="">
            {t('delivery.night', { status: fsi(totals.data.nightStatus) })}
          </p>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{t('delivery.note')}</p>
      {totals.error && (
        <ErrorBanner className="p-2.5" title={t('delivery.failedTitle')} message={apiErrorMessage(totals.error, t('delivery.failed'))} />
      )}
      <DpGrid
        rows={rows}
        columns={sentColumns}
        rowId={(r) => r.warehouse}
        height="h-[10rem]"
        marker={{ 'data-dp-delivery-totals': '' }}
        onRowClicked={pick}
      />
      <h3 className="mt-2 text-sm font-semibold">{t('delivery.unmetTitle')}</h3>
      <p className="text-xs text-muted-foreground" data-dp-delivery-unmet-note="">
        {t('delivery.unmetNote')}
      </p>
      <DpGrid
        rows={rows}
        columns={unmetColumns}
        rowId={(r) => r.warehouse}
        height="h-[10rem]"
        marker={{ 'data-dp-delivery-unmet': '' }}
        onRowClicked={pick}
      />
      {!warehouse && <p className="text-xs text-muted-foreground">{t('delivery.pickWarehouse')}</p>}

      <div className="mt-2 flex flex-wrap items-end gap-3">
        <h3 className="text-sm font-semibold" data-dp-delivery-lines-title="">
          {t('delivery.lines', { n: fsi(String(count.n)) })}
          {lineWarehouse && (
            <>
              {' · '}
              <Ltr>{lineWarehouse}</Ltr>
            </>
          )}
        </h3>
        <Field label={t('delivery.show')}>
          <Select value={state} onChange={(e) => setState(e.target.value)} data-dp-delivery-state="">
            {LINE_FILTERS.map((f) => (
              <option key={f} value={f}>
                {t(`delivery.filter.${f}`)}
              </option>
            ))}
            <option value="">{t('delivery.filter.all')}</option>
          </Select>
        </Field>
        {typed.show && <OrderTypeFilter value={typed.filter} onChange={setKept} />}
      </div>
      {linesOff ? (
        <p className="text-xs text-muted-foreground" data-dp-delivery-lines-off="">
          {t('delivery.linesOff')}
        </p>
      ) : (
        <>
          {lines.error && (
            <ErrorBanner className="p-2.5" title={t('delivery.failedTitle')} message={apiErrorMessage(lines.error, t('delivery.failed'))} />
          )}
          {count.more && (
            <p className="text-xs text-muted-foreground" data-dp-delivery-more="">
              {t('delivery.more', {
                shown: fsi(String(count.more.shown)),
                total: fsi(String(count.more.total)),
              })}
            </p>
          )}
          <DpGrid
            rows={typed.rows}
            columns={lineColumns}
            rowId={(l) => `${l.day}|${l.warehouse}|${l.store}|${l.item}`}
            height="h-[24rem]"
            marker={{ 'data-dp-delivery-lines': '' }}
          />
        </>
      )}
    </section>
  )
}

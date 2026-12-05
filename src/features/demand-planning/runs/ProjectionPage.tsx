import { useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { apiErrorMessage } from '@/core/api'
import { canViewDeadStock } from '@/core/demand-planning-dead-stock'
import { deadStockReturnsHref } from '@/core/demand-planning-routes'
import type { ProjectionInbound, ProjectionReturn, ProjectionShortfall } from '@/core/models/demand-planning-projection'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning } from './access'
import DpGrid, { num } from './DpGrid'
import ProjectionChart from './ProjectionChart'
import { PROJECTION_KEY, projectionApi } from './projection-api'
import { pickLocation, projectionAddress, projectionRows, returnKind, returnsOf, type ProjectionRow } from './shortages'
import { dayOf, switchedOff } from './supply'
import SupplyHeader, { useSupplyWarehouse } from './SupplyHeader'

const NS = 'demand-planning-runs'

/**
 * Demand planning — projected stock (oms 1023, BackOffice 4722): an item's stock at a warehouse by day for 28 days, as a
 * chart with the table under it (the same rows, `projectionRows`): the stock at the end of each day, what arrives, what
 * the stores order, and the part not covered — "short", never negative stock. Below them the stores short and the item's
 * open purchase order lines (an overdue line is not counted). Opened from a Shortages row (`?item=&location=`) or by item.
 *
 * Behind `DemandPlanning:03`. The warehouse picked here is the other supply pages' too.
 */
export default function ProjectionPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('projection.title')} subtitle={t('projection.subtitle')}>
      <Projection />
    </ScreenGate>
  )
}

function Projection() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const [warehouse, setWarehouse] = useSupplyWarehouse()
  // The item and location shown are the address's, read back on every change (a Show, a location picked, Back, Forward).
  const item = (params.get('item') ?? '').trim()
  const location = params.get('location') ?? ''
  const [typed, setTyped] = useState(item)
  // The box follows the address when the item changes there (Back, Forward, a Shortages row): never a stale item typed.
  const [typedFor, setTypedFor] = useState(item)
  if (typedFor !== item) {
    setTypedFor(item)
    setTyped(item)
  }
  const answer = useQuery({
    queryKey: [...PROJECTION_KEY, 'item', warehouse, item],
    queryFn: () => projectionApi.projection(warehouse, item),
    retry: false,
  })
  const d = answer.data
  const shown = pickLocation(d?.locations ?? [], location)
  const rows = useMemo(() => projectionRows(shown?.days ?? []), [shown])
  // oms 1052 (BackOffice 4807): the returns coming back from stores, only where the server counts them. A row opens its
  // return for a reader who may open the dead-stock pages.
  const returns = returnsOf(d, shown)
  const navigate = useNavigate()
  const mayOpenReturn = canViewDeadStock(usePermissions())

  const dayColumns = useMemo<ColDef<ProjectionRow>[]>(
    () => [
      { field: 'day', headerName: t('projection.col.day'), width: 120 },
      ...(
        [
          ['stockQty', 'stock'],
          ['inboundQty', 'inbound'],
          // What the stores' issued returns bring that day, beside what arrives from suppliers.
          ...(returns.on ? ([['returnQty', 'returns']] as const) : []),
          ['drawQty', 'draw'],
          ['shortQty', 'short'],
        ] as const
      ).map<ColDef<ProjectionRow>>(([field, series]) => ({
        field,
        headerName: t(`projection.series.${series}`),
        flex: 1,
        minWidth: 90,
        type: 'numericColumn',
        cellRenderer:
          field === 'shortQty'
            ? (p: { value: number }) =>
                p.value > 0 ? (
                  <span data-dp-short="">
                    <StatusBadge sev="bad">{num(p.value, 3)}</StatusBadge>
                  </span>
                ) : (
                  // a bare '0' string is not drawn by the grid: wrap it
                  <span>{num(p.value, 3)}</span>
                )
            : undefined,
        valueFormatter: field === 'shortQty' ? undefined : (p) => num(p.value, 3),
      })),
    ],
    [t, returns.on],
  )
  const returnColumns = useMemo<ColDef<ProjectionReturn>[]>(
    () => [
      {
        colId: 'kind',
        headerName: t('projection.col.state'),
        width: 190,
        valueGetter: (p) => (p.data ? returnKind(p.data) : ''),
        cellRenderer: (p: { value: string }) =>
          p.value ? (
            <span data-dp-return-kind={p.value}>
              <StatusBadge sev={p.value === 'issued' ? 'ok' : p.value === 'overdue' ? 'bad' : 'mute'}>{t(`projection.returnKind.${p.value}`)}</StatusBadge>
            </span>
          ) : null,
      },
      { field: 'store', headerName: t('projection.col.store'), flex: 1, minWidth: 90 },
      { field: 'qty', headerName: t('projection.col.qty'), width: 100, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'issuedOn', headerName: t('projection.col.issuedOn'), width: 115, valueFormatter: (p) => dayOf(String(p.value ?? '')) },
      { field: 'arrivesOn', headerName: t('projection.col.arrivesOn'), width: 115, valueFormatter: (p) => dayOf(String(p.value ?? '')) },
    ],
    [t],
  )
  const shortfallColumns = useMemo<ColDef<ProjectionShortfall>[]>(
    () => [
      { field: 'day', headerName: t('projection.col.day'), width: 120, valueFormatter: (p) => dayOf(String(p.value ?? '')) },
      { field: 'store', headerName: t('projection.col.store'), flex: 1, minWidth: 90 },
      { field: 'drawQty', headerName: t('projection.col.drawQty'), width: 110, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
    ],
    [t],
  )
  const inboundColumns = useMemo<ColDef<ProjectionInbound>[]>(
    () => [
      {
        field: 'isOverdue',
        headerName: t('projection.col.state'),
        width: 170,
        cellRenderer: (p: { value: boolean }) =>
          p.value ? (
            <span data-dp-overdue="">
              <StatusBadge sev="bad">{t('projection.overdueBadge')}</StatusBadge>
            </span>
          ) : null,
      },
      { colId: 'document', headerName: t('projection.col.document'), width: 140, valueGetter: (p) => (p.data ? `${p.data.document}/${p.data.line}` : '') },
      {
        field: 'supplierName',
        headerName: t('projection.col.supplier'),
        flex: 1,
        minWidth: 140,
        tooltipValueGetter: (p) => (p.data ? fsi(formatPair(p.data.supplier, p.data.supplierName)) : ''),
      },
      { field: 'openQty', headerName: t('projection.col.openQty'), width: 100, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'expectedDate', headerName: t('projection.col.expectedDate'), width: 115, valueFormatter: (p) => dayOf(String(p.value ?? '')) },
      {
        field: 'expectedSource',
        headerName: t('projection.col.rule'),
        width: 210,
        valueFormatter: (p) => (p.value ? t(`inbound.source.${p.value}`, { defaultValue: String(p.value) }) : ''),
      },
    ],
    [t],
  )

  // Each change is made on the address's own latest value, so a warehouse picked meanwhile is never written back over.
  const show = (e: FormEvent) => {
    e.preventDefault()
    setParams((prev) => projectionAddress(prev, { item: typed }))
  }
  const pickStorage = (next: string) => setParams((prev) => projectionAddress(prev, { location: next }))
  const day = dayOf(d?.day ?? '')
  const stamp = day
    ? [
        t('shortages.day', { day: fsi(day) }),
        d?.builtBy ? t(`shortages.builtBy.${d.builtBy}`, { release: fsi(d.releaseId), defaultValue: d.builtBy }) : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  const firstShort = dayOf(shown?.firstShortDay ?? '')
  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-projection="">
      <SupplyHeader
        warehouse={warehouse || d?.warehouse || ''}
        warehouses={d?.warehouses ?? []}
        onWarehouse={setWarehouse}
        stampText={stamp}
        builtTime={d?.builtTime ?? ''}
        status={d?.status ?? ''}
        error={d?.error ?? ''}
        other={{ to: '/demand-planning/shortages', labelKey: 'projection.toShortages' }}
      />
      <form className="flex flex-wrap items-end gap-3" onSubmit={show}>
        <Field label={t('projection.item')} className="w-48">
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} inputMode="numeric" data-dp-projection-item="" />
        </Field>
        <Button type="submit" className="mb-0.5" data-dp-projection-show="">
          {t('projection.show')}
        </Button>
        {(d?.locations.length ?? 0) > 1 && (
          <Field label={t('projection.location')}>
            <Select value={shown?.storageLocation ?? ''} onChange={(e) => pickStorage(e.target.value)} data-dp-projection-location="">
              {d!.locations.map((l) => (
                <option key={l.storageLocation} value={l.storageLocation}>
                  {fsi(l.storageLocation)}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </form>
      <p className="text-xs text-muted-foreground">{t('projection.note')}</p>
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
      {d && !day && <p className="text-sm text-muted-foreground">{t('shortages.noProjection')}</p>}
      {d && day && !item && <p className="text-sm text-muted-foreground">{t('projection.pickItem')}</p>}
      {d && day && item && !shown && (
        <p className="text-sm text-muted-foreground" data-dp-projection-none="">
          {t('projection.notProjected', { item: fsi(item) })}
        </p>
      )}
      {shown && (
        <>
          <h2 className="text-sm font-semibold" data-dp-projection-heading="">
            <Ltr>{d?.item}</Ltr> {d?.itemName && <bdi className="font-normal text-muted-foreground">{d.itemName}</bdi>}
          </h2>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm" data-dp-projection-summary="">
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">{t('projection.stockToday')}</dt>
              <dd className="font-medium tabular-nums">
                <Ltr>{num(shown.stockToday, 3)}</Ltr>
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">{t('projection.shortQty')}</dt>
              <dd className="font-medium tabular-nums">
                <Ltr>{num(shown.shortQty, 3)}</Ltr>
              </dd>
            </div>
            {returns.on && (
              <div className="flex gap-1.5" data-dp-projection-returns-proposed="">
                <dt className="text-muted-foreground">{t('projection.returnsProposed')}</dt>
                <dd className="font-medium tabular-nums">
                  <Ltr>{num(returns.proposedQty, 3)}</Ltr> <span className="font-normal text-muted-foreground">{t('projection.returnsProposedHint')}</span>
                </dd>
              </div>
            )}
            <div>
              {firstShort ? (
                <StatusBadge sev="bad">{t('projection.firstShortDay', { day: fsi(firstShort) })}</StatusBadge>
              ) : (
                <StatusBadge sev="ok">{t('projection.neverShort')}</StatusBadge>
              )}
            </div>
          </dl>
          <section className="rounded-lg border border-border bg-card p-2">
            <ProjectionChart rows={rows} item={d?.item ?? item} />
          </section>
          <section className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold">{t('projection.daysTitle')}</h3>
            <DpGrid rows={rows} columns={dayColumns} rowId={(r) => r.day} height="h-[24rem]" marker={{ 'data-dp-projection-days': '' }} />
          </section>
          {shown.shortfalls.length > 0 && (
            <section className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold">{t('projection.shortfallsTitle')}</h3>
              <DpGrid
                rows={shown.shortfalls}
                columns={shortfallColumns}
                rowId={(s) => `${s.day}|${s.store}`}
                height="h-[14rem]"
                marker={{ 'data-dp-projection-shortfalls': '' }}
              />
            </section>
          )}
          {returns.returns.length > 0 && (
            <section className="flex flex-col gap-1.5" data-dp-projection-returns-section="">
              <h3 className="text-sm font-semibold">{t('projection.returnsTitle')}</h3>
              <p className="text-xs text-muted-foreground">
                {t('projection.returnsNote')}
                {mayOpenReturn && <> {t('projection.returnsOpen')}</>}
              </p>
              <DpGrid
                rows={returns.returns}
                columns={returnColumns}
                rowId={(r) => `${r.returnId}|${r.kind}|${r.store}`}
                height="h-[12rem]"
                marker={{ 'data-dp-projection-returns': '' }}
                onRowClicked={mayOpenReturn ? (r) => navigate(deadStockReturnsHref({ return: r.returnId })) : undefined}
              />
            </section>
          )}
          {shown.inbound.length > 0 && (
            <section className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold">{t('projection.inboundTitle')}</h3>
              <DpGrid
                rows={shown.inbound}
                columns={inboundColumns}
                rowId={(l) => `${l.document}|${l.line}`}
                height="h-[12rem]"
                marker={{ 'data-dp-projection-inbound': '' }}
              />
            </section>
          )}
        </>
      )}
    </div>
  )
}

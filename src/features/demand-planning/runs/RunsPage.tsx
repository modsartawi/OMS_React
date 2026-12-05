import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FileText, Loader2, Play, RefreshCw } from 'lucide-react'
import { apiErrorData, apiErrorMessage } from '@/core/api'
import { ORDER_KINDS, type OrderKind, type Run } from '@/core/models/demand-planning'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { formatCount, formatPair, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canRunDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import StoreLists from './StoreLists'
import {
  MAX_STORES,
  isOpen,
  parseStores,
  pollEvery,
  progress,
  refusedStores,
  startBlock,
  statusSeverity,
  storageLocationsOf,
  timeOf,
  today,
} from './runs'
import { runsQuery, storesShown } from './today'

const NS = 'demand-planning-runs'

/**
 * Demand planning — Runs (oms 1018, BackOffice spec 4700 / ticket 4703): start the auto order for a warehouse, a storage
 * location and a list of stores on the server, and watch each store finish. The server calculates exactly what the
 * desktop's MRP Process does and writes the same order rows; this page starts it and reads the progress.
 *
 * Behind `canOpenDemandPlanning` (`DemandPlanning:03`); the start form only with `canRunDemandPlanning`
 * (`DemandPlanning:06`). Both fail closed; the doors check again.
 */
export default function RunsPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <Runs />
    </ScreenGate>
  )
}

function Runs() {
  const permissions = usePermissions()
  // oms 1029: Today opens this page on a day and a run (`?day=&run=`), its failed stores only (`&stores=failed`).
  const [params, setParams] = useSearchParams()
  const opened = runsQuery(params.toString())
  const [day, setDay] = useState(() => opened.day ?? today())
  const [selected, setSelected] = useState<string | null>(opened.run)
  const showAll = () =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.delete('stores')
        return next
      },
      { replace: true },
    )
  const select = (runId: string) => {
    setSelected(runId)
    if (opened.failedOnly) showAll()
  }
  return (
    <div className="flex flex-col gap-4">
      {canRunDemandPlanning(permissions) && <StartForm onStarted={(run) => { setDay(run.day); select(run.runId) }} />}
      <DayRuns day={day} onDay={setDay} selected={selected} onSelect={select} />
      {selected && <RunStores runId={selected} failedOnly={opened.failedOnly} onShowAll={showAll} />}
    </div>
  )
}

function StartForm({ onStarted }: { onStarted: (run: Run) => void }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const [orderKind, setOrderKind] = useState<OrderKind>('regular')
  const [warehouse, setWarehouse] = useState('')
  const [storageLocation, setStorageLocation] = useState('')
  const [pasted, setPasted] = useState('')

  const warehouses = useQuery({ queryKey: [...RUNS_KEY, 'warehouses'], queryFn: () => runsApi.warehouses(), staleTime: 5 * 60_000 })
  const locations = storageLocationsOf(warehouses.data ?? [], warehouse)
  const stores = parseStores(pasted)
  const regular = orderKind === 'regular'
  const block = startBlock({ orderKind, warehouse: regular ? warehouse : '', storageLocation: regular ? storageLocation : '', stores })

  const start = useMutation({
    mutationFn: () =>
      runsApi.start({
        orderKind,
        warehouse: regular ? warehouse : '',
        storageLocation: regular ? storageLocation : '',
        stores,
      }),
    onSuccess: (run) => {
      notify.success(t('start.started'), t('start.startedDetail', { order: fsi(run.orderNumber), stores: fsi(String(run.storeCount)) }))
      setPasted('')
      void client.invalidateQueries({ queryKey: RUNS_KEY })
      onStarted(run)
    },
  })
  const named = start.isError ? refusedStores(apiErrorData(start.error)) : []

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3" data-dp-start="">
      <h2 className="text-sm font-semibold">{t('start.title')}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('start.orderKind')}>
          <Select value={orderKind} onChange={(e) => setOrderKind(e.target.value as OrderKind)} data-dp-kind="">
            {ORDER_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`kind.${k}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('start.warehouse')}>
          <Select
            value={regular ? warehouse : ''}
            disabled={!regular}
            onChange={(e) => {
              setWarehouse(e.target.value)
              setStorageLocation('')
            }}
            data-dp-warehouse=""
          >
            <option value="">{regular ? t('start.choose') : t('start.notForDirect')}</option>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.warehouse} value={w.warehouse}>
                {fsi(w.warehouse)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('start.storageLocation')}>
          <Select
            value={regular ? storageLocation : ''}
            disabled={!regular || warehouse === ''}
            onChange={(e) => setStorageLocation(e.target.value)}
            data-dp-sloc=""
          >
            <option value="">{regular ? t('start.choose') : t('start.notForDirect')}</option>
            {(warehouses.data ?? [])
              .find((w) => w.warehouse === warehouse)
              ?.storageLocations.filter((s) => locations.includes(s.storageLocation))
              .map((s) => (
                <option key={s.storageLocation} value={s.storageLocation}>
                  {fsi(formatPair(s.storageLocation, s.description))}
                </option>
              ))}
          </Select>
        </Field>
      </div>
      <StoreLists stores={stores} onPick={setPasted} />
      <Field
        label={t('start.stores')}
        hint={
          stores.length > MAX_STORES
            ? t('start.tooMany', { max: fsi(String(MAX_STORES)) })
            : t('start.storesHint', { n: fsi(String(stores.length)) })
        }
        invalid={stores.length > MAX_STORES}
      >
        <Textarea
          rows={4}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder={t('start.storesPlaceholder')}
          dir="ltr"
          data-dp-stores=""
        />
      </Field>
      {warehouses.isError && <ErrorBanner className="p-2.5" message={apiErrorMessage(warehouses.error, t('start.warehousesFailed'))} />}
      {start.isError && (
        <ErrorBanner className="p-2.5" title={t('start.refused')} message={apiErrorMessage(start.error, t('start.failed'))}>
          {named.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-1.5" data-dp-refused-stores="">
              {named.map((s) => (
                <li key={s} className="rounded bg-card px-1.5 py-0.5 text-xs font-medium">
                  <Ltr>{s}</Ltr>
                </li>
              ))}
            </ul>
          )}
        </ErrorBanner>
      )}
      <div className="flex items-center gap-3">
        <Button onClick={() => start.mutate()} disabled={block !== null || start.isPending} data-dp-start-button="">
          {start.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Play className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {t('start.go')}
        </Button>
        {block !== null && <span className="text-xs text-muted-foreground">{t(`start.block.${block}`)}</span>}
      </div>
    </section>
  )
}

function DayRuns({
  day,
  onDay,
  selected,
  onSelect,
}: {
  day: string
  onDay: (day: string) => void
  selected: string | null
  onSelect: (runId: string) => void
}) {
  const { t } = useTranslation(NS)
  const runs = useQuery({
    queryKey: [...RUNS_KEY, 'day', day],
    queryFn: () => runsApi.day(day),
    refetchInterval: (q) => pollEvery(q.state.data),
    retry: false,
  })
  const list = runs.data ?? []

  return (
    <section className="flex flex-col gap-2" data-dp-runs="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('runs.day')}>
          <Input type="date" value={day} onChange={(e) => e.target.value && onDay(e.target.value)} className="w-fit" data-dp-day="" />
        </Field>
        <Button variant="secondary" onClick={() => void runs.refetch()} disabled={runs.isFetching}>
          {runs.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden />}
          {t('runs.refresh')}
        </Button>
      </div>
      {runs.isError && <ErrorBanner className="p-2.5" title={t('runs.failedTitle')} message={apiErrorMessage(runs.error, t('runs.failed'))} />}
      {runs.isSuccess && list.length === 0 && <p className="text-sm text-muted-foreground">{t('runs.none')}</p>}
      {list.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                {['started', 'kind', 'warehouse', 'order', 'by', 'progress', 'status', 'lines'].map((c) => (
                  <th key={c} className="px-2 py-1.5 text-start font-medium">
                    {t(`runs.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((run) => {
                const p = progress(run)
                return (
                  <tr
                    key={run.runId}
                    onClick={() => onSelect(run.runId)}
                    className={`cursor-pointer border-t border-border hover:bg-muted/40 ${selected === run.runId ? 'bg-primary-050' : ''}`}
                    aria-selected={selected === run.runId}
                    data-dp-run={run.runId}
                  >
                    <td className="px-2 py-1.5 tabular-nums">
                      <Ltr>{timeOf(run.addedTime)}</Ltr>
                    </td>
                    <td className="px-2 py-1.5">{t(`kind.${run.orderKind}`, { defaultValue: run.orderKind })}</td>
                    <td className="px-2 py-1.5">
                      <Ltr>{run.warehouse === '' ? '' : formatPair(run.warehouse, run.storageLocation)}</Ltr>
                    </td>
                    <td className="px-2 py-1.5">
                      <Ltr>{run.orderNumber}</Ltr>
                    </td>
                    <td className="px-2 py-1.5">
                      <Ltr>{run.startedBy}</Ltr>
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <div className="h-full bg-primary-800" style={{ width: `${p.percent}%` }} />
                        </div>
                        <span className="text-xs tabular-nums">
                          <Ltr>{formatCount(p.closed, p.total)}</Ltr>
                        </span>
                        {run.failed > 0 && (
                          <span className="text-xs text-danger-800">{t('runs.failedStores', { n: fsi(String(run.failed)) })}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <StatusBadge sev={statusSeverity(run.status)}>{t(`status.${run.status}`, { defaultValue: run.status })}</StatusBadge>
                    </td>
                    <td className="px-2 py-1.5 tabular-nums">
                      <Ltr>{run.lines}</Ltr>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function RunStores({ runId, failedOnly, onShowAll }: { runId: string; failedOnly: boolean; onShowAll: () => void }) {
  const { t } = useTranslation(NS)
  const run = useQuery({
    queryKey: [...RUNS_KEY, 'one', runId],
    queryFn: () => runsApi.one(runId),
    refetchInterval: (q) => (q.state.data && !isOpen(q.state.data) ? false : 5000),
    retry: false,
  })
  if (run.isError) return <ErrorBanner className="p-2.5" title={t('stores.failedTitle')} message={apiErrorMessage(run.error, t('stores.failed'))} />
  if (!run.data) return <p className="text-sm text-muted-foreground">{t('stores.loading')}</p>
  const stores = storesShown(run.data.stores, failedOnly)

  return (
    <section className="flex flex-col gap-2" data-dp-run-stores={runId}>
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold">{t('stores.title', { order: fsi(run.data.orderNumber) })}</h2>
        <Link
          to={`/demand-planning/runs/${encodeURIComponent(runId)}/order`}
          className="inline-flex items-center gap-1 text-xs text-primary-800 hover:underline"
          data-dp-open-order=""
        >
          <FileText className="h-3.5 w-3.5" aria-hidden />
          {t('stores.openOrder')}
        </Link>
        {failedOnly && (
          <span className="flex items-center gap-2 text-xs" data-dp-failed-only="">
            <span className="text-danger-800">{t('stores.failedOnly')}</span>
            <Button variant="ghost" onClick={onShowAll} className="h-auto px-1 py-0 text-xs text-primary-800 hover:underline">
              {t('stores.showAll')}
            </Button>
          </span>
        )}
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {['store', 'status', 'lines', 'attempts', 'error'].map((c) => (
                <th key={c} className="px-2 py-1.5 text-start font-medium">
                  {t(`stores.col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stores.map((s) => (
              <tr key={s.store} className="border-t border-border" data-dp-store={s.store}>
                <td className="px-2 py-1.5">
                  <Ltr>{s.store}</Ltr>
                </td>
                <td className="px-2 py-1.5">
                  <StatusBadge sev={statusSeverity(s.status)}>{t(`status.${s.status}`, { defaultValue: s.status })}</StatusBadge>
                </td>
                <td className="px-2 py-1.5 tabular-nums">
                  <Ltr>{s.lines}</Ltr>
                </td>
                <td className="px-2 py-1.5 tabular-nums">
                  <Ltr>{s.attempts}</Ltr>
                </td>
                <td className="px-2 py-1.5 text-xs text-danger-800">
                  <bdi>{s.error}</bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, Play, RefreshCw } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { BENCH_METHODS, type BenchRun, type SpeedClassStoreCounts } from '@/core/models/demand-planning-forecast'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { formatRange, fsi } from '@/core/util/bidi'
import { canOpenDemandPlanning, canRunDemandPlanning } from './access'
import { RUNS_KEY, runsApi } from './api'
import {
  GROUP_METRICS,
  benchBlock,
  benchPoll,
  benchRefusal,
  compareByGroup,
  compareTotals,
  isNoCategory,
  verdict,
  verdictSentence,
  type Better,
  type GroupMetric,
  type MethodValues,
} from './bench'
import { BENCH_KEY, benchApi } from './bench-api'
import { num } from './DpGrid'
import { timeOf, today } from './runs'
import SpeedClassName from './SpeedClassName'
import { dayOf, switchedOff } from './supply'

const NS = 'demand-planning-runs'

/**
 * Demand planning — the test bench (oms 1049, BackOffice spec 4791 tickets 4792-4796): replay a past period of a warehouse under
 * each method and score it, the methods side by side with the better figure named, by speed class and by category. The bench
 * changes no order; deliveries are assumed on time and in full. Below it, a store's speed classes of the latest night (4794).
 *
 * Behind `canOpenDemandPlanning` (`DemandPlanning:03`); the start form only with `canRunDemandPlanning` (`:06`). The server's
 * `DemandPlanning:Forecast:Bench` off = the routes' 404, said plainly.
 */
export default function BenchPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenDemandPlanning} ns={NS} title={t('bench.title')} subtitle={t('bench.subtitle')}>
      <Bench />
    </ScreenGate>
  )
}

function Bench() {
  const { t } = useTranslation(NS)
  const permissions = usePermissions()
  const [params, setParams] = useSearchParams()
  const selected = params.get('run') ?? ''
  const select = (id: string) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.set('run', id)
        return next
      },
      { replace: true },
    )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 p-3 text-sm" data-dp-bench-notes="">
        <p className="font-medium" data-dp-bench-no-order="">
          {t('bench.noOrder')}
        </p>
        <p data-dp-bench-assumption="">{t('bench.assumption')}</p>
        <p className="text-muted-foreground">{t('bench.goal')}</p>
      </div>
      {canRunDemandPlanning(permissions) && <StartForm onStarted={(run) => select(run.benchRunId)} />}
      <BenchRuns selected={selected} onSelect={select} />
      {selected && <BenchResult benchRunId={selected} />}
      <SpeedClasses />
    </div>
  )
}

function StartForm({ onStarted }: { onStarted: (run: BenchRun) => void }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const [warehouse, setWarehouse] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [methods, setMethods] = useState<string[]>(['today', 'in-stock-days'])
  const warehouses = useQuery({ queryKey: [...RUNS_KEY, 'warehouses'], queryFn: () => runsApi.warehouses(), staleTime: 5 * 60_000 })
  const block = benchBlock({ warehouse, from, to, methods }, today())
  const start = useMutation({
    mutationFn: () => benchApi.start({ warehouse, from, to, methods }),
    onSuccess: (run) => {
      void client.invalidateQueries({ queryKey: BENCH_KEY })
      onStarted(run)
    },
  })
  const refusal = start.isError ? benchRefusal(start.error) : null
  const toggle = (m: string) => setMethods((now) => (now.includes(m) ? now.filter((x) => x !== m) : BENCH_METHODS.filter((x) => x === m || now.includes(x))))

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3" data-dp-bench-start="">
      <h2 className="text-sm font-semibold">{t('bench.start.title')}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('bench.start.warehouse')}>
          <Select value={warehouse} onChange={(e) => setWarehouse(e.target.value)} data-dp-bench-warehouse="">
            <option value="">{t('bench.start.choose')}</option>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.warehouse} value={w.warehouse}>
                {fsi(w.warehouse)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('bench.start.from')}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-fit" data-dp-bench-from="" />
        </Field>
        <Field label={t('bench.start.to')}>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-fit" data-dp-bench-to="" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('bench.start.methods')} data-dp-bench-methods="">
        <span className="text-xs text-muted-foreground">{t('bench.start.methods')}</span>
        {BENCH_METHODS.map((m) => (
          <Chip key={m} on={methods.includes(m)} onClick={() => toggle(m)} data-dp-bench-method={m}>
            {t(`bench.method.${m}`)}
          </Chip>
        ))}
      </div>
      {warehouses.isError && <ErrorBanner className="p-2.5" message={apiErrorMessage(warehouses.error, t('bench.start.warehousesFailed'))} />}
      {refusal ? (
        <ErrorBanner className="p-2.5" title={t('bench.start.refused')} message={refusal.historyFrom ? t('bench.refusal.history', { from: fsi(refusal.historyFrom), needed: fsi(refusal.neededFrom) }) : t('bench.refusal.noHistory')} />
      ) : (
        start.isError && (
          <ErrorBanner
            className="p-2.5"
            title={t('bench.start.refused')}
            message={switchedOff(start.error) ? t('bench.off') : apiErrorMessage(start.error, t('bench.start.failed'))}
          />
        )
      )}
      <div className="flex items-center gap-3">
        <Button onClick={() => start.mutate()} disabled={block !== null || start.isPending} data-dp-bench-go="">
          {start.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Play className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {t('bench.start.go')}
        </Button>
        {block !== null && <span className="text-xs text-muted-foreground">{t(`bench.start.block.${block}`)}</span>}
      </div>
    </section>
  )
}

const stateSeverity = (state: string): Severity =>
  state === 'done' ? 'ok' : state === 'failed' || state === 'refused' ? 'bad' : state === 'running' ? 'go' : 'mute'

const period = (run: BenchRun) => formatRange(dayOf(run.from), dayOf(run.to))

function BenchRuns({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const { t } = useTranslation(NS)
  const runs = useQuery({
    queryKey: [...BENCH_KEY, 'runs'],
    queryFn: () => benchApi.list(''),
    refetchInterval: (q) => benchPoll(q.state.data),
    retry: false,
  })
  const list = runs.data ?? []
  if (switchedOff(runs.error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-bench-off="">
        {t('bench.off')}
      </p>
    )
  return (
    <section className="flex flex-col gap-2" data-dp-bench-runs="">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold">{t('bench.runs.title')}</h2>
        <Button variant="secondary" onClick={() => void runs.refetch()} disabled={runs.isFetching}>
          {runs.isFetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden />}
          {t('bench.runs.refresh')}
        </Button>
      </div>
      {runs.isError && <ErrorBanner className="p-2.5" title={t('bench.runs.failedTitle')} message={apiErrorMessage(runs.error, t('bench.runs.failed'))} />}
      {runs.isSuccess && list.length === 0 && <p className="text-sm text-muted-foreground">{t('bench.runs.none')}</p>}
      {list.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                {(['started', 'warehouse', 'period', 'methods', 'by', 'state'] as const).map((c) => (
                  <th key={c} className="px-2 py-1.5 text-start font-medium">
                    {t(`bench.runs.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((run) => (
                <tr
                  key={run.benchRunId}
                  onClick={() => onSelect(run.benchRunId)}
                  className={`cursor-pointer border-t border-border hover:bg-muted/40 ${selected === run.benchRunId ? 'bg-primary-050' : ''}`}
                  aria-selected={selected === run.benchRunId}
                  data-dp-bench-run={run.benchRunId}
                >
                  <td className="px-2 py-1.5 tabular-nums">
                    <Ltr>{`${dayOf(run.addedTime)} ${timeOf(run.addedTime)}`}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">
                    <Ltr>{run.warehouse}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">
                    <Ltr>{period(run)}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">{run.methods.map((m) => t(`bench.method.${m}`, { defaultValue: m })).join(t('bench.listSeparator'))}</td>
                  <td className="px-2 py-1.5">
                    <Ltr>{run.startedBy}</Ltr>
                  </td>
                  <td className="px-2 py-1.5">
                    <StatusBadge sev={stateSeverity(run.state)}>{t(`bench.state.${run.state}`, { defaultValue: run.state })}</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function BenchResult({ benchRunId }: { benchRunId: string }) {
  const { t } = useTranslation(NS)
  const [by, setBy] = useState<'speedClass' | 'category'>('speedClass')
  const [metric, setMetric] = useState<GroupMetric>('emptyShelfDays')
  const run = useQuery({
    queryKey: [...BENCH_KEY, 'run', benchRunId],
    queryFn: () => benchApi.one(benchRunId),
    refetchInterval: (q) => benchPoll(q.state.data ? [q.state.data] : undefined),
    retry: false,
  })
  const r = run.data
  if (run.isError) return <ErrorBanner className="p-2.5" title={t('bench.result.failedTitle')} message={apiErrorMessage(run.error, t('bench.result.failed'))} />
  if (!r) return <p className="text-sm text-muted-foreground">{t('bench.result.loading')}</p>
  const methods = r.methods
  const totals = compareTotals(r)
  const groups = compareByGroup(r, by, metric)
  const said = verdict(r)
  const methodName = (m: string) => t(`bench.method.${m}`, { defaultValue: m })
  const value = (v: number | null) => (v === null ? t('bench.result.noScore') : num(v, 2))

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3" data-dp-bench-result={r.state}>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <h2 className="text-sm font-semibold">{t('bench.result.title', { warehouse: fsi(r.warehouse), period: fsi(period(r)) })}</h2>
        <StatusBadge sev={stateSeverity(r.state)}>{t(`bench.state.${r.state}`, { defaultValue: r.state })}</StatusBadge>
        {r.state === 'done' && (
          <span className="text-muted-foreground">
            {t('bench.result.size', { stores: fsi(String(r.stores)), items: fsi(String(r.storeItems)), days: fsi(String(r.days)) })}
          </span>
        )}
      </div>
      {r.error && <ErrorBanner className="p-2.5" title={t('bench.result.runFailed')} message={r.error} />}
      {r.state === 'done' && !r.stockFrom && <p className="text-xs text-muted-foreground">{t('bench.result.noStockHistory')}</p>}
      {said && (
        <p className="text-sm font-medium" data-dp-bench-verdict={said.best}>
          {t(`bench.verdict.${verdictSentence(said)}`, {
            best: methodName(said.best),
            against: methodName(said.against),
            days: fsi(num(said.fewerDays, 2)),
            change: fsi(num(Math.abs(said.valueChange ?? 0), 1)),
          })}
        </p>
      )}
      {totals.length > 0 && (
        <CompareTable
          marker="data-dp-bench-totals"
          head={t('bench.result.figure')}
          methods={methods}
          rows={totals.map((row) => ({ key: row.metric, label: t(`bench.metric.${row.metric}`), values: row.values, better: row.better }))}
          value={value}
          methodName={methodName}
        />
      )}
      {totals.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('bench.result.by')}>
              <Select value={by} onChange={(e) => setBy(e.target.value as 'speedClass' | 'category')} className="w-fit" data-dp-bench-by="">
                <option value="speedClass">{t('bench.result.bySpeedClass')}</option>
                <option value="category">{t('bench.result.byCategory')}</option>
              </Select>
            </Field>
            <Field label={t('bench.result.metric')}>
              <Select value={metric} onChange={(e) => setMetric(e.target.value as GroupMetric)} className="w-fit" data-dp-bench-metric="">
                {GROUP_METRICS.map((m) => (
                  <option key={m} value={m}>
                    {t(`bench.metric.${m}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <CompareTable
            marker="data-dp-bench-groups"
            head={by === 'speedClass' ? t('bench.result.bySpeedClass') : t('bench.result.byCategory')}
            methods={methods}
            rows={groups.map((g) => ({
              key: g.key,
              label: by === 'speedClass' ? <SpeedClassName code={g.key} /> : <bdi>{isNoCategory(g.key) ? t('bench.result.noCategory') : g.key}</bdi>,
              values: g.values,
              better: g.better,
            }))}
            value={value}
            methodName={methodName}
          />
        </>
      )}
      <p className="text-xs text-muted-foreground" data-dp-bench-result-assumption="">
        {t('bench.assumption')}
      </p>
    </section>
  )
}

/** The methods side by side: a row per figure or group, a column per method, and the better method named in words. */
function CompareTable({
  marker,
  head,
  methods,
  rows,
  value,
  methodName,
}: {
  marker: string
  head: string
  methods: string[]
  rows: { key: string; label: ReactNode; values: MethodValues; better: Better }[]
  value: (v: number | null) => string
  methodName: (m: string) => string
}) {
  const { t } = useTranslation(NS)
  const betterText = (b: Better) => (b === null ? '' : b === 'same' ? t('bench.better.same') : t('bench.better.method', { method: methodName(b) }))
  return (
    <div className="overflow-x-auto rounded-lg border border-border" {...{ [marker]: '' }}>
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            <th className="px-2 py-1.5 text-start font-medium">{head}</th>
            {methods.map((m) => (
              <th key={m} className="px-2 py-1.5 text-end font-medium">
                {methodName(m)}
              </th>
            ))}
            <th className="px-2 py-1.5 text-start font-medium">{t('bench.better.title')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t border-border" data-dp-bench-row={row.key}>
              <td className="px-2 py-1.5">{row.label}</td>
              {methods.map((m) => (
                <td key={m} className={`px-2 py-1.5 text-end tabular-nums ${row.better === m ? 'font-semibold' : ''}`}>
                  <Ltr>{value(row.values[m] ?? null)}</Ltr>
                </td>
              ))}
              <td className="px-2 py-1.5" data-dp-bench-better={row.better ?? ''}>
                {betterText(row.better)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SpeedClasses() {
  const { t } = useTranslation(NS)
  const [typed, setTyped] = useState('')
  const [store, setStore] = useState('')
  const counts = useQuery({
    queryKey: [...BENCH_KEY, 'speed-classes', store],
    queryFn: () => benchApi.speedClasses(store),
    enabled: store !== '',
    retry: false,
  })
  return (
    <section className="flex flex-col gap-2 border-t pt-3" data-dp-speed-classes="">
      <div>
        <h2 className="text-sm font-semibold">{t('speedClass.title')}</h2>
        <p className="text-xs text-muted-foreground">{t('speedClass.hint')}</p>
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setStore(typed.trim().toUpperCase())
        }}
      >
        <Field label={t('speedClass.store')}>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} className="w-28" dir="ltr" data-dp-speed-class-store="" />
        </Field>
        <Button type="submit" variant="secondary" disabled={typed.trim() === ''}>
          {t('speedClass.show')}
        </Button>
      </form>
      {switchedOff(counts.error) ? (
        <p className="text-sm text-muted-foreground">{t('speedClass.off')}</p>
      ) : (
        counts.isError && <ErrorBanner className="p-2.5" title={t('speedClass.failedTitle')} message={apiErrorMessage(counts.error, t('speedClass.failed'))} />
      )}
      {counts.data && <SpeedClassCounts counts={counts.data} />}
    </section>
  )
}

function SpeedClassCounts({ counts }: { counts: SpeedClassStoreCounts }) {
  const { t } = useTranslation(NS)
  if (!counts.night) return <p className="text-sm text-muted-foreground">{t('speedClass.noNight')}</p>
  return (
    <>
      <p className="text-sm">{t('speedClass.night', { store: fsi(counts.store), night: fsi(dayOf(counts.night)) })}</p>
      <div className="overflow-x-auto rounded-lg border border-border" data-dp-speed-class-counts="">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {(['class', 'items', 'stocked', 'units', 'value'] as const).map((c) => (
                <th key={c} className={`px-2 py-1.5 font-medium ${c === 'class' ? 'text-start' : 'text-end'}`}>
                  {t(`speedClass.col.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...counts.classes, { speedClass: 'all', items: counts.items, stockedItems: counts.stockedItems, stockUnits: counts.stockUnits, stockValue: counts.stockValue }].map(
              (c) => (
                <tr key={c.speedClass} className={`border-t border-border ${c.speedClass === 'all' ? 'font-semibold' : ''}`}>
                  <td className="px-2 py-1.5">{c.speedClass === 'all' ? t('speedClass.total') : <SpeedClassName code={c.speedClass} />}</td>
                  <td className="px-2 py-1.5 text-end tabular-nums">
                    <Ltr>{num(c.items)}</Ltr>
                  </td>
                  <td className="px-2 py-1.5 text-end tabular-nums">
                    <Ltr>{num(c.stockedItems)}</Ltr>
                  </td>
                  <td className="px-2 py-1.5 text-end tabular-nums">
                    <Ltr>{num(c.stockUnits, 3)}</Ltr>
                  </td>
                  <td className="px-2 py-1.5 text-end tabular-nums">
                    <Ltr>{num(c.stockValue, 3)}</Ltr>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

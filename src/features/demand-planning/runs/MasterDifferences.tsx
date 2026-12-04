import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { ColDef } from 'ag-grid-community'
import { Download, Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import type { MasterDifference } from '@/core/models/demand-planning'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'
import { writeWorkbook, xlsxFileName } from '@/core/util/grid-xlsx'
import { RUNS_KEY, runsApi } from './api'
import { stampOf } from './changes'
import DpGrid, { num } from './DpGrid'
import {
  DIFFERENCE_SHOWS,
  differenceSheet,
  filterDifferences,
  mastersModeOf,
  requestLookup,
  requestOf,
  ruleLabel,
  runsOf,
  sectionOf,
  type DifferenceFilter,
  type DifferenceShow,
} from './master-differences'
import RequestLink from './RequestLink'
import { switchedOff } from './supply'

const NS = 'demand-planning-runs'
const K = 'comparison.masters'

/**
 * The Comparison page's second comparison (oms 1034, BackOffice 4732 / 4733): a run of the warehouse on the new masters
 * beside the desktop's. The lines whose quantity differs, each with both quantities and the rule that made the difference
 * (linked to its change request), and the lines the excluded list would have removed, with the warehouse's stock.
 *
 * Not drawn with masters off for the run (the run's own mode, read when it started), nor where the server's
 * `DemandPlanning:Masters` is off (the route's 404), nor for a warehouse with no run that day.
 */
export default function MasterDifferences({ warehouse, day, released }: { warehouse: string; day: string; released: string }) {
  const { t } = useTranslation(NS)
  const [picked, setPicked] = useState('')
  const [filter, setFilter] = useState<DifferenceFilter>({ store: '', show: 'all' })
  const dayRuns = useQuery({
    queryKey: [...RUNS_KEY, 'day', day],
    queryFn: () => runsApi.day(day),
    enabled: warehouse !== '',
    retry: false,
  })
  const { runs, chosen } = runsOf(dayRuns.data ?? [], warehouse, picked, released)
  const run = runs.find((r) => r.runId === chosen)
  // A run that says it started with masters off is not asked: the section would not be drawn.
  const asked = !!run && (run.mastersMode === undefined || mastersModeOf(run.mastersMode) !== 'off')
  const differences = useQuery({
    queryKey: [...RUNS_KEY, 'master-differences', chosen],
    queryFn: () => runsApi.masterDifferences(chosen),
    enabled: asked,
    retry: false,
  })
  const v = differences.data
  const rows = useMemo(() => (v ? filterDifferences(v.rows, filter) : []), [v, filter])
  const ruleText = (row: MasterDifference) => t(`${K}.rule.${ruleLabel(row)}`)
  const exported = useMutation({
    mutationFn: async () => {
      if (!v) return
      const header = ['store', 'item', 'description', 'desktop', 'masters', 'rule', 'ruleId', 'excludedList', 'stock', 'note'].map((c) =>
        t(`${K}.col.${c}`),
      )
      const sheet = differenceSheet(t(`${K}.sheet`), v.rows, filter, { header, kind: ruleText, yes: t(`${K}.yes`), no: '' })
      await writeWorkbook([sheet], xlsxFileName(`master-differences-${v.warehouse}-${v.day.slice(0, 10)}`))
    },
  })
  const columns = useMemo<ColDef<MasterDifference>[]>(
    () => [
      { field: 'store', headerName: t(`${K}.col.store`), width: 90 },
      { field: 'item', headerName: t(`${K}.col.item`), width: 100 },
      { field: 'description', headerName: t(`${K}.col.description`), flex: 1, minWidth: 180, tooltipField: 'description' },
      { field: 'desktopQty', headerName: t(`${K}.col.desktop`), width: 100, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      { field: 'mastersQty', headerName: t(`${K}.col.masters`), width: 110, type: 'numericColumn', valueFormatter: (p) => num(p.value, 3) },
      {
        colId: 'rule',
        headerName: t(`${K}.col.rule`),
        width: 190,
        valueGetter: (p) => (p.data ? t(`${K}.rule.${ruleLabel(p.data)}`) : ''),
        tooltipField: 'ruleId',
      },
      {
        colId: 'request',
        headerName: t(`${K}.col.request`),
        width: 170,
        sortable: false,
        cellRenderer: (p: { data?: MasterDifference }) => (p.data ? <RuleRequest row={p.data} day={v?.day ?? day} /> : null),
      },
      {
        colId: 'excludedList',
        headerName: t(`${K}.col.excludedList`),
        width: 120,
        valueGetter: (p) => (p.data && (p.data.onExcludedList || p.data.ruleKind === 'excluded-list') ? t(`${K}.yes`) : ''),
      },
      {
        field: 'stockAtWarehouse',
        headerName: t(`${K}.col.stock`),
        width: 130,
        type: 'numericColumn',
        // The stock is recorded only for a line on the excluded list (4733); elsewhere it is absent, not zero.
        valueFormatter: (p) => (p.data && (p.data.onExcludedList || p.data.ruleKind === 'excluded-list') ? num(p.value, 3) : ''),
      },
      { field: 'note', headerName: t(`${K}.col.note`), flex: 1, minWidth: 180, tooltipField: 'note' },
    ],
    [t, v?.day, day],
  )

  if (!run || !asked) return null
  if (differences.isError && switchedOff(differences.error)) return null
  if (v && sectionOf(v) === 'hidden') return null

  return (
    <section className="flex flex-col gap-3 border-t pt-3" data-dp-master-differences="">
      <div>
        <h2 className="text-base font-semibold">{t(`${K}.title`)}</h2>
        <p className="text-xs text-muted-foreground">{t(`${K}.hint`)}</p>
      </div>
      {runs.length > 1 && (
        <Field label={t(`${K}.run`)}>
          <Select value={chosen} onChange={(e) => setPicked(e.target.value)} className="w-fit" data-dp-master-differences-run="">
            {runs.map((r) => (
              <option key={r.runId} value={r.runId}>
                {t(`${K}.runOption`, { time: fsi(stampOf(r.addedTime)), order: fsi(r.orderNumber) })}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {differences.isError && (
        <ErrorBanner className="p-2.5" title={t(`${K}.failedTitle`)} message={apiErrorMessage(differences.error, t(`${K}.failed`))} />
      )}
      {differences.isPending && <p className="text-sm text-muted-foreground">{t(`${K}.loading`)}</p>}
      {v && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm" data-dp-master-differences-header="">
            <StatusBadge sev={mastersModeOf(v.mode) === 'on' ? 'ok' : 'go'}>
              {t(`${K}.mode`, { mode: t(`${K}.modes.${mastersModeOf(v.mode)}`) })}
            </StatusBadge>
            <span data-dp-master-differences-count={v.total}>{t(`${K}.count`, { count: fsi(String(v.total)) })}</span>
            {v.failedStores > 0 && (
              <StatusBadge sev="bad">{t(`${K}.failedStores`, { count: fsi(String(v.failedStores)) })}</StatusBadge>
            )}
          </div>
          {sectionOf(v) === 'none' ? (
            <p className="text-sm" data-dp-master-differences-none="">
              {t(`${K}.none`)}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <Field label={t(`${K}.store`)}>
                  <Input
                    value={filter.store}
                    onChange={(e) => setFilter({ ...filter, store: e.target.value })}
                    className="w-28"
                    dir="ltr"
                    data-dp-master-differences-store=""
                  />
                </Field>
                <Field label={t(`${K}.show`)}>
                  <Select
                    value={filter.show}
                    onChange={(e) => setFilter({ ...filter, show: e.target.value as DifferenceShow })}
                    className="w-fit"
                    data-dp-master-differences-show=""
                  >
                    {DIFFERENCE_SHOWS.map((s) => (
                      <option key={s} value={s}>
                        {t(`${K}.shows.${s}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <span className="text-sm text-muted-foreground">
                  {t(`${K}.shown`, { shown: fsi(String(rows.length)), total: fsi(String(v.rows.length)) })}
                </span>
                <Button
                  onClick={() => exported.mutate()}
                  disabled={rows.length === 0 || exported.isPending}
                  className="ms-auto"
                  data-dp-master-differences-export=""
                >
                  {exported.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Download className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {t(`${K}.export`)}
                </Button>
              </div>
              {exported.isError && (
                <ErrorBanner className="p-2.5" title={t(`${K}.exportFailed`)} message={apiErrorMessage(exported.error, t(`${K}.exportFailed`))} />
              )}
              <DpGrid
                rows={rows}
                columns={columns}
                rowId={(r) => `${r.store}|${r.item}|${r.ruleKind}`}
                marker={{ 'data-dp-master-differences-lines': '' }}
              />
            </>
          )}
        </>
      )}
    </section>
  )
}

/**
 * A difference's change request: its number linked to its page, "imported, no request", or "not found" where the route that
 * lists the rule does not carry it (a cluster's list exception, an uplift that did not win). Read as the row comes into view.
 */
function RuleRequest({ row, day }: { row: MasterDifference; day: string }) {
  const { t } = useTranslation(NS)
  const lookup = requestLookup(row, day)
  const answer = useQuery({
    queryKey: [...RUNS_KEY, 'rule-request', lookup?.path ?? '', lookup?.params ?? {}],
    queryFn: () => runsApi.ruleAnswer(lookup!.path, lookup!.params),
    enabled: lookup !== null,
    staleTime: 5 * 60_000,
    retry: false,
  })
  if (!lookup) return null
  if (answer.isPending) return <span className="text-muted-foreground">{t(`${K}.request.loading`)}</span>
  if (answer.isError) return <span className="text-muted-foreground">{t(`${K}.request.failed`)}</span>
  const found = requestOf(lookup, answer.data, row.ruleId)
  if (found.state === 'request') return <RequestLink id={found.requestId} />
  return (
    <span className="text-muted-foreground">
      {t(`${K}.request.${found.state}`)}
      {found.state === 'notFound' && (
        <>
          {' '}
          <Ltr>{row.ruleId}</Ltr>
        </>
      )}
    </span>
  )
}

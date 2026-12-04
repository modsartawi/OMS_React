import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { AlertTriangle, Check, Download, Eye, Loader2, Pencil, Plus, Send, Upload, X } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import { EXTRA_ORDER_STATES } from '@/core/models/demand-planning-other-orders'
import { PUSH_READINGS, type PushCheck, type PushMeasure, type PushPlan, type PushPlanStoreLine, type PushResolution } from '@/core/models/demand-planning-pushes'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import { useSession } from '@/core/session'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import type { Severity } from '@/core/ui/severity'
import { TD, TH } from '@/core/ui/sheet-table'
import { saveBlob } from '@/core/util/download-file'
import { formatRange, fsi } from '@/core/util/bidi'
import { canApprovePushes, canPlanPushes, canViewPushes } from './access'
import { REASON_MAX, stamp } from './manual'
import PriorityLine from '@/core/demand-planning/PriorityLine'
import { warehousePriority } from '@/core/demand-planning/priority'
import { PUSHES_KEY, pushesApi } from './pushes-api'
import {
  CEILING_DEFAULT,
  CEILING_MAX,
  CEILING_MIN,
  emptyForm,
  formBlock,
  formOf,
  guardsOffOf,
  NAME_MAX,
  planActions,
  planBody,
  previewRows,
  previewTotals,
  pushRefusal,
  pushRefusalKey,
  rowResult,
  sharePercent,
  stockAgainst,
  uploadProblems,
  type PushForm,
} from './pushes'

const NS = 'demand-planning-other-orders'
const RUNS = 'demand-planning-runs'

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/**
 * Demand planning — pushes (oms 1036, BackOffice spec 4716 / 4740 / 4741 / 4744): a planner plans a push (chosen items to
 * chosen stores: typed, uploaded, or a rule over the matrix's clusters and regions), sees it store by store as the three
 * guards would treat it today, and asks for approval; another planner approves it, seeing first any guard turned off; each
 * store's next release draws it. A plan in progress shows how many stores are drawn; the Measured tab reads how earlier
 * pushes sold within eight weeks. The preview and the plan name the warehouse's order between the order types when stock is
 * short (the priority line; by default pushes come last).
 *
 * Behind `DemandPlanningPushes:03`; plan with `:01`; approve with `:02`, never the author (the doors check again).
 */
export default function PushesPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewPushes} ns={NS} keyPrefix="push.access" title={t('push.title')} subtitle={t('push.subtitle')}>
      <Pushes />
    </ScreenGate>
  )
}

type Tab = 'plans' | 'new' | 'measured'

const planSeverity = (state: string): Severity =>
  state === 'Approved' ? 'go' : state === 'Drawn' ? 'ok' : state === 'Cancelled' ? 'mute' : 'warn'
const readingSeverity = (reading: string): Severity => (reading === 'Sold' ? 'ok' : reading === 'OnShelf' ? 'warn' : 'mute')
const resultSeverity = (kind: string): Severity => (kind === 'sent' ? 'ok' : kind === 'reduced' ? 'go' : 'warn')

/**
 * A refusal in the reader's language when the page knows its code, else the server's sentence; a refusal that names the bad
 * stores, items or lines keeps the server's list after the page's words (isolated: it is the server's text in a string sink).
 */
function useRefusal() {
  const { t } = useTranslation(NS)
  return (err: unknown): string => {
    const { key, detail } = pushRefusal(err)
    if (!key) return detail || t('push.failed')
    return detail ? `${t(key)} ${fsi(detail)}` : t(key)
  }
}

const n = (value: number) => (Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '')

function Pushes() {
  const { t } = useTranslation(NS)
  const canPlan = canPlanPushes(usePermissions())
  const [tab, setTab] = useState<Tab>('plans')
  const [picked, setPicked] = useState<string | null>(null)
  const [editing, setEditing] = useState<PushPlan | null>(null)
  // The plans as the list first reads them (the same read, shared): a 404 means pushes are switched off, and then there is
  // nothing to plan — no New tab, as the Opening page hides Generate.
  const first = { state: '', warehouse: '' }
  const list = useQuery({ queryKey: [...PUSHES_KEY, 'list', first], queryFn: () => pushesApi.list(first), retry: false })
  const off = list.error instanceof ApiError && list.error.statusCode === 404
  const canNew = canPlan && !off

  return (
    <div className="flex flex-col gap-3" data-dp-push="">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex gap-1" role="tablist" aria-label={t('push.tabs.aria')}>
          <Chip variant="tab" on={tab === 'plans'} onClick={() => setTab('plans')} data-dp-push-tab="plans">
            {t('push.tabs.plans')}
          </Chip>
          {canNew && (
            <Chip
              variant="tab"
              on={tab === 'new'}
              onClick={() => {
                setEditing(null)
                setTab('new')
              }}
              data-dp-push-tab="new"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              {t('push.tabs.new')}
            </Chip>
          )}
          <Chip variant="tab" on={tab === 'measured'} onClick={() => setTab('measured')} data-dp-push-tab="measured">
            {t('push.tabs.measured')}
          </Chip>
        </div>
      </div>

      {tab === 'plans' && (
        <Plans
          picked={picked}
          onPick={setPicked}
          onEdit={(plan) => {
            setEditing(plan)
            setTab('new')
          }}
        />
      )}
      {tab === 'new' && canNew && (
        <Editor
          key={editing?.pushPlanId ?? 'new'}
          editing={editing}
          onSaved={(plan) => {
            setEditing(null)
            setPicked(plan.pushPlanId)
            setTab('plans')
          }}
          onClose={() => {
            setEditing(null)
            setTab('plans')
          }}
        />
      )}
      {tab === 'measured' && <Measured />}
    </div>
  )
}

// ---- the plans ---------------------------------------------------------------------------------------------------------

function Plans({ picked, onPick, onEdit }: { picked: string | null; onPick: (id: string) => void; onEdit: (plan: PushPlan) => void }) {
  const { t } = useTranslation(NS)
  const [state, setState] = useState('')
  const [warehouse, setWarehouse] = useState('')
  const query = { state, warehouse: warehouse.trim().toUpperCase() }
  const list = useQuery({ queryKey: [...PUSHES_KEY, 'list', query], queryFn: () => pushesApi.list(query), retry: false })
  const off = list.error instanceof ApiError && list.error.statusCode === 404

  const columns = useMemo<ColDef<PushPlan>[]>(
    () => [
      { field: 'addedTime', headerName: t('push.list.col.added'), width: 140, valueFormatter: (p) => stamp(String(p.value ?? '')) },
      { field: 'name', headerName: t('push.list.col.name'), flex: 1, minWidth: 180 },
      { field: 'warehouse', headerName: t('push.list.col.warehouse'), width: 110 },
      {
        field: 'state',
        headerName: t('push.list.col.state'),
        width: 170,
        cellRenderer: (p: { data?: PushPlan }) =>
          p.data ? <StatusBadge sev={planSeverity(p.data.state)}>{t(`state.${p.data.state}`, { defaultValue: p.data.state })}</StatusBadge> : null,
      },
      {
        colId: 'drawn',
        headerName: t('push.list.col.drawn'),
        width: 150,
        valueGetter: (p) => (p.data ? t('push.list.drawnOf', { drawn: p.data.drawnStores, stores: p.data.storeCount }) : ''),
      },
      { field: 'units', headerName: t('push.list.col.units'), width: 100, type: 'numericColumn' },
      {
        colId: 'guardsOff',
        headerName: t('push.list.col.guards'),
        width: 140,
        valueGetter: (p) => (p.data && p.data.guardsOff.length > 0 ? t('push.list.guardsOff', { n: p.data.guardsOff.length }) : ''),
      },
      { field: 'author', headerName: t('push.list.col.author'), width: 130 },
    ],
    [t],
  )

  const plans = list.data?.plans ?? []
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('push.list.state')}>
          <Select value={state} onChange={(e) => setState(e.target.value)} data-dp-push-filter-state="">
            <option value="">{t('push.list.allStates')}</option>
            {EXTRA_ORDER_STATES.map((s) => (
              <option key={s} value={s}>
                {t(`state.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('push.list.warehouse')}>
          <Input value={warehouse} onChange={(e) => setWarehouse(e.target.value)} placeholder={t('push.list.allWarehouses')} className="w-32" data-dp-push-filter-wh="" />
        </Field>
        {list.data && (
          <span className="text-xs text-muted-foreground">
            {list.data.total > plans.length
              ? t('push.list.more', { shown: fsi(String(plans.length)), total: fsi(String(list.data.total)) })
              : t('push.list.count', { n: fsi(String(list.data.total)) })}
          </span>
        )}
      </div>
      {off ? (
        <p className="rounded-md border border-border p-2.5 text-sm" data-dp-push-off="">
          {t('push.off')}
        </p>
      ) : (
        <>
          {list.isError && <ErrorBanner className="p-2.5" title={t('push.list.failedTitle')} message={apiErrorMessage(list.error, t('push.failed'))} />}
          {list.data && plans.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-dp-push-empty="">
              {t('push.list.empty')}
            </p>
          ) : (
            <div className="h-[14rem] w-full" data-dp-push-plans="">
              <AgGridReact<PushPlan>
                theme={omsGridTheme}
                rowData={plans}
                columnDefs={columns}
                defaultColDef={DEFAULT_COL_DEF as ColDef<PushPlan>}
                rowHeight={OMS_GRID_ROW_HEIGHT}
                headerHeight={OMS_GRID_HEADER_HEIGHT}
                animateRows={false}
                getRowId={(p) => p.data.pushPlanId}
                onRowClicked={(e) => e.data && onPick(e.data.pushPlanId)}
              />
            </div>
          )}
          {picked ? (
            <Detail key={picked} planId={picked} onEdit={onEdit} />
          ) : (
            plans.length > 0 && <p className="text-sm text-muted-foreground">{t('push.list.pick')}</p>
          )}
        </>
      )}
    </div>
  )
}

/** One plan: who planned and approved it, the guards (and any turned off), its items, and store by store where it is. */
function Detail({ planId, onEdit }: { planId: string; onEdit: (plan: PushPlan) => void }) {
  const { t } = useTranslation(NS)
  const refusal = useRefusal()
  const permissions = usePermissions()
  const user = useSession((s) => s.userId) ?? ''
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const one = useQuery({ queryKey: [...PUSHES_KEY, 'one', planId], queryFn: () => pushesApi.one(planId), retry: false })
  // How it sold: its own measure, read from its warehouse's measured pushes until found (not only the newest 200).
  const drawnAny = (one.data?.drawnStores ?? 0) > 0
  const measured = useQuery({
    queryKey: [...PUSHES_KEY, 'measure-of', planId],
    queryFn: () => pushesApi.measureOf(planId, one.data?.warehouse ?? ''),
    retry: false,
    enabled: drawnAny,
  })
  const measure = measured.data ?? null
  const write = useMutation({
    mutationFn: (run: () => Promise<PushPlan>) => run(),
    onSuccess: (plan) => {
      queryClient.setQueryData([...PUSHES_KEY, 'one', planId], plan)
      void queryClient.invalidateQueries({ queryKey: [...PUSHES_KEY, 'list'] })
    },
  })
  // A double click lands both clicks before React re-renders the button disabled: one press approves (or cancels) once.
  const sending = useRef(false)
  const doWrite = (run: () => Promise<PushPlan>, done: string) => {
    if (sending.current) return
    sending.current = true
    write.mutate(run, {
      onSuccess: () => notify.success(t(done)),
      onSettled: () => {
        sending.current = false
      },
    })
  }

  if (one.isError) return <ErrorBanner className="p-2.5" title={t('push.list.failedTitle')} message={refusal(one.error)} />
  if (!one.data) return <p className="text-sm text-muted-foreground">{t('push.detail.loading')}</p>
  const p = one.data
  const can = planActions(p, user, { canPlan: canPlanPushes(permissions), canApprove: canApprovePushes(permissions) })
  const own = p.state === 'Draft' && p.author.trim().toLowerCase() === user.trim().toLowerCase()
  const busy = write.isPending
  const off = p.guardsOff.length > 0 ? p.guardsOff : guardsOffOf(p.guards)
  const rows = p.stores.flatMap((s) => s.lines.map((l) => ({ store: s, line: l })))

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border p-3" data-dp-push-plan={p.pushPlanId}>
      {/* A guard turned off is read before Approve: above the row that holds it. */}
      {off.length > 0 ? (
        <div className="flex items-start gap-2 rounded-md border border-attention-border bg-attention-050 p-2.5 text-sm text-attention-800" data-dp-push-guards-off={off.join(',')}>
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {t('push.detail.guardsOff', { guards: off.map((g) => t(`push.guard.${g}`, { defaultValue: g })).join(t('push.detail.and')) })}
            {p.guards?.skipAboveCover && ` ${t('push.detail.ceiling', { days: fsi(String(p.guards.coverCeilingDays)) })}`}
            {can.approve && ` ${t('push.detail.guardsOffApprove')}`}
          </span>
        </div>
      ) : (
        p.guards && (
          <p className="text-xs text-muted-foreground" data-dp-push-guards-on="">
            {t('push.detail.guardsOn', { days: fsi(String(p.guards.coverCeilingDays)) })}
          </p>
        )
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold">
          <bdi>{p.name}</bdi>
        </h3>
        <StatusBadge sev={planSeverity(p.state)}>{t(`state.${p.state}`, { defaultValue: p.state })}</StatusBadge>
        <span className="text-xs text-muted-foreground">
          {t('push.detail.meta', { warehouse: fsi(p.warehouse), basis: t(`push.basis.${p.basis}`, { defaultValue: p.basis }) })}
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {own && (
            <span className="text-xs text-muted-foreground" data-dp-push-own="">
              {t('push.detail.own')}
            </span>
          )}
          {can.edit && (
            <Button variant="secondary" onClick={() => onEdit(p)} disabled={busy} data-dp-push-edit="">
              <Pencil className="h-3.5 w-3.5" aria-hidden />
              {t('push.detail.edit')}
            </Button>
          )}
          {can.approve && (
            <Button onClick={() => doWrite(() => pushesApi.approve(p.pushPlanId), 'push.detail.approved')} disabled={busy} data-dp-push-approve="">
              <Check className="h-3.5 w-3.5" aria-hidden />
              {t('push.detail.approve')}
            </Button>
          )}
          {can.cancel &&
            (asking ? (
              <span className="flex items-center gap-2">
                <span className="text-xs">{t('push.detail.cancelAsk')}</span>
                <Button
                  variant="danger"
                  onClick={() => {
                    setAsking(false)
                    doWrite(() => pushesApi.cancel(p.pushPlanId), 'push.detail.cancelled')
                  }}
                  disabled={busy}
                  data-dp-push-cancel-yes=""
                >
                  {t('push.detail.yes')}
                </Button>
                <Button variant="ghost" onClick={() => setAsking(false)} disabled={busy}>
                  {t('push.detail.no')}
                </Button>
              </span>
            ) : (
              <Button variant="danger-outlined" onClick={() => setAsking(true)} disabled={busy} data-dp-push-cancel="">
                <X className="h-3.5 w-3.5" aria-hidden />
                {t('push.detail.cancel')}
              </Button>
            ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('push.detail.by', { author: fsi(p.author), at: fsi(stamp(p.addedTime)) })}
        {p.approvedBy && ` · ${t('push.detail.approvedBy', { by: fsi(p.approvedBy), at: fsi(stamp(p.approvedTime)) })}`}
        {p.cancelledBy && ` · ${t('push.detail.cancelledBy', { by: fsi(p.cancelledBy), at: fsi(stamp(p.cancelledTime)) })}`}
        {p.reason && (
          <>
            {' · '}
            <bdi>{p.reason}</bdi>
          </>
        )}
      </p>
      <p className="text-sm" data-dp-push-progress={`${p.drawnStores}/${p.storeCount}`}>
        {t('push.detail.progress', {
          drawn: fsi(String(p.drawnStores)),
          stores: fsi(String(p.storeCount)),
          units: fsi(String(p.units)),
          lines: fsi(String(p.lineCount)),
          drawnLines: fsi(String(p.drawnLines)),
        })}
      </p>

      <PriorityLine priority={warehousePriority(p)} />
      {measure && measure.reading ? (
        <p className="text-sm" data-dp-push-measure={measure.reading}>
          {t('push.detail.measure', { share: fsi(sharePercent(measure.share)), sold: fsi(n(measure.unitsSold)), sent: fsi(n(measure.unitsSent)) })}{' '}
          <StatusBadge sev={readingSeverity(measure.reading)}>{t(`push.reading.${measure.reading}`, { defaultValue: measure.reading })}</StatusBadge>
        </p>
      ) : (
        p.state === 'Drawn' &&
        measured.isSuccess && (
          <p className="text-xs text-muted-foreground" data-dp-push-measure="none">
            {t('push.detail.notMeasured')}
          </p>
        )
      )}

      {write.isError && (
        <div data-dp-push-refusal={pushRefusalKey(write.error)?.replace('push.refusal.', '') ?? ''}>
          <ErrorBanner className="p-2.5" title={t('push.detail.refusedTitle')} message={refusal(write.error)} />
        </div>
      )}

      {p.items.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border" data-dp-push-items="">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('push.col.item')}</th>
                <th className={TH}>{t('push.col.description')}</th>
                <th className={TH}>{t('push.col.perStore')}</th>
                <th className={TH}>{t('push.col.stores')}</th>
                <th className={TH}>{t('push.col.units')}</th>
                <th className={TH}>{t('push.col.shelfMax')}</th>
              </tr>
            </thead>
            <tbody>
              {p.items.map((i) => (
                <tr key={i.item} className="border-t border-border">
                  <td className={TD}>
                    <Ltr>{i.item}</Ltr>
                  </td>
                  <td className={`${TD} max-w-[18rem] truncate`} title={i.description}>
                    <bdi>{i.description}</bdi>
                  </td>
                  <td className={TD}>{i.packs > 0 ? t('push.col.packs', { n: fsi(n(i.packs)) }) : i.qty > 0 ? <Ltr>{n(i.qty)}</Ltr> : t('push.col.perLine')}</td>
                  <td className={TD}>
                    <Ltr>{i.stores}</Ltr>
                  </td>
                  <td className={TD}>
                    <Ltr>{n(i.units)}</Ltr>
                  </td>
                  <td className={TD}>{i.shelfMax > 0 ? <Ltr>{n(i.shelfMax)}</Ltr> : t('push.col.none')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h4 className="text-sm font-semibold">{t('push.detail.stores')}</h4>
      <div className="max-h-[28rem] overflow-auto rounded-md border border-border" data-dp-push-stores="">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
            <tr>
              <th className={TH}>{t('push.col.store')}</th>
              <th className={TH}>{t('push.col.region')}</th>
              <th className={TH}>{t('push.col.item')}</th>
              <th className={TH}>{t('push.col.planned')}</th>
              <th className={TH}>{t('push.col.checked')}</th>
              <th className={TH}>{t('push.col.release')}</th>
              <th className={TH}>{t('push.col.outcome')}</th>
              <th className={TH}>{t('push.col.sent')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ store, line }) => (
              <StoreLineRow key={line.extraLineId || `${store.store}|${line.item}`} store={store.store} region={store.region} line={line} planState={p.state} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** One store's line: what it plans, what the guards saw when saved, the release that drew it and what it sent. */
function StoreLineRow({ store, region, line, planState }: { store: string; region: string; line: PushPlanStoreLine; planState: string }) {
  const { t } = useTranslation(NS)
  const check = line.check
  const seen = check ? rowResult(check) : null
  return (
    <tr className="border-t border-border" data-dp-push-line={`${store}|${line.item}`}>
      <td className={TD}>
        <Ltr>{store}</Ltr>
      </td>
      <td className={TD}>{region ? <bdi>{region}</bdi> : ''}</td>
      <td className={TD} title={line.description}>
        <Ltr>{line.item}</Ltr>
      </td>
      <td className={TD}>
        <Ltr>{n(line.qty)}</Ltr>
      </td>
      <td className={TD}>
        {check && seen ? (
          <span className="flex flex-col gap-0.5">
            <span>
              <StatusBadge sev={resultSeverity(seen.kind)}>{t(`push.result.${seen.kind}`)}</StatusBadge>
            </span>
            <span className="text-xs text-muted-foreground">
              {t('push.detail.seen', {
                stock: fsi(n(check.stock)),
                days: check.daysOfCover === null ? t('push.preview.noSale') : fsi(n(check.daysOfCover)),
              })}
              {seen.reason && ` · ${t(`${RUNS}:reason.${seen.reason}`, { defaultValue: seen.reason })}`}
            </span>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">{t('push.detail.notChecked')}</span>
        )}
      </td>
      <td className={TD} data-dp-push-release={line.drawnRunId ? 'drawn' : 'waiting'}>
        {line.drawnRunId ? (
          <Link to={`/demand-planning/runs/${encodeURIComponent(line.drawnRunId)}/release`} className="text-primary hover:underline">
            {t('push.detail.drawn', { day: fsi(stamp(line.releaseDay).slice(0, 10)), wave: fsi(line.waveCode) })}
          </Link>
        ) : planState === 'Approved' ? (
          t('push.detail.waiting')
        ) : planState === 'Draft' ? (
          t('push.detail.draft')
        ) : planState === 'Cancelled' ? (
          t('push.detail.notSent')
        ) : (
          ''
        )}
      </td>
      <td className={TD}>
        {line.outcome ? (
          <span>
            {t(`${RUNS}:outcome.${line.outcome}`, { defaultValue: line.outcome })}
            {line.reason && <span className="block text-xs text-muted-foreground">{t(`${RUNS}:reason.${line.reason}`, { defaultValue: line.reason })}</span>}
          </span>
        ) : (
          ''
        )}
      </td>
      <td className={TD}>{line.drawnRunId ? <Ltr>{n(line.sentQty)}</Ltr> : ''}</td>
    </tr>
  )
}

// ---- the editor --------------------------------------------------------------------------------------------------------

/** The plan's form beside its preview: the stores, those that get it, those skipped, and a row per store and item. */
function Editor({ editing, onSaved, onClose }: { editing: PushPlan | null; onSaved: (plan: PushPlan) => void; onClose: () => void }) {
  const { t } = useTranslation(NS)
  const refusal = useRefusal()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<PushForm>(() => (editing ? formOf(editing) : emptyForm()))
  const [previewed, setPreviewed] = useState<{ body: string; answer: PushResolution } | null>(null)
  const set = (patch: Partial<PushForm>) => setForm((f) => ({ ...f, ...patch }))
  // A double click lands both clicks before React re-renders the button disabled: one press saves one plan.
  const sending = useRef(false)
  const block = formBlock(form)
  const bodyText = block === null ? JSON.stringify(planBody(form)) : ''
  const matrix = useQuery({ queryKey: [...PUSHES_KEY, 'matrix'], queryFn: () => pushesApi.matrix(), retry: false, enabled: form.basis === 'Rule' })

  // The body travels as the mutation's variables: the answer is kept with the form as it was SENT, never as the render it
  // lands in (TanStack swaps a running mutation's callbacks for the latest render's), so an edit made while it was checked
  // marks the preview stale.
  const preview = useMutation({
    mutationFn: (sent: string) => pushesApi.resolve(JSON.parse(sent) as ReturnType<typeof planBody>),
    onSuccess: (answer, sent) => setPreviewed({ body: sent, answer }),
  })
  const upload = useMutation({
    mutationFn: (file: File) => pushesApi.upload(file),
    onMutate: () => set({ uploaded: null }),
    onSuccess: (answer) => {
      set({ uploaded: answer.lines })
      setPreviewed(null)
      notify.success(t('push.upload.read', { n: answer.lines.length }))
    },
  })
  const template = useMutation({
    mutationFn: () => pushesApi.template(),
    onSuccess: (file) => saveBlob(file.filename ?? 'push-plan-template.xlsx', file.blob),
  })
  const save = useMutation({
    mutationFn: () => (editing ? pushesApi.update(editing.pushPlanId, planBody(form)) : pushesApi.create(planBody(form))),
    onError: () => {
      sending.current = false
    },
    onSuccess: (plan) => {
      queryClient.setQueryData([...PUSHES_KEY, 'one', plan.pushPlanId], plan)
      void queryClient.invalidateQueries({ queryKey: [...PUSHES_KEY, 'list'] })
      notify.success(t('push.editor.saved'))
      onSaved(plan)
    },
  })
  const problems = uploadProblems(upload.error)
  const stale = previewed !== null && previewed.body !== bodyText
  const off = guardsOffOf({ skipBlocked: form.skipBlocked, skipAboveCover: form.skipAboveCover, coverCeilingDays: 0, shelfMaximum: form.shelfMaximum })

  return (
    <div className="flex flex-wrap items-start gap-3" data-dp-push-editor={editing?.pushPlanId ?? 'new'}>
      <section className="flex min-w-[20rem] flex-[2_1_22rem] flex-col gap-3 rounded-lg border border-border p-3" data-dp-push-form="">
        <h3 className="text-sm font-semibold">{editing ? t('push.editor.editTitle') : t('push.editor.title')}</h3>
        <Field label={t('push.editor.name')}>
          <Input value={form.name} maxLength={NAME_MAX} onChange={(e) => set({ name: e.target.value })} data-dp-push-name="" />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Field label={t('push.editor.warehouse')}>
            <Input value={form.warehouse} maxLength={10} onChange={(e) => set({ warehouse: e.target.value })} className="w-28" data-dp-push-wh="" />
          </Field>
          <Field label={t('push.editor.storageLocation')} hint={t('push.editor.storageLocationHint')}>
            <Input value={form.storageLocation} maxLength={10} onChange={(e) => set({ storageLocation: e.target.value })} className="w-28" data-dp-push-sloc="" />
          </Field>
        </div>
        <Field label={t('push.editor.reason')}>
          <Textarea value={form.reason} onChange={(e) => set({ reason: e.target.value })} rows={2} maxLength={REASON_MAX} className="w-full" data-dp-push-reason="" />
        </Field>

        <fieldset className="flex flex-col gap-2 rounded-md border border-border p-2.5">
          <legend className="px-1 text-xs font-semibold text-muted-foreground">{t('push.editor.how')}</legend>
          <div className="flex flex-wrap gap-3" role="radiogroup">
            {(['Lines', 'Upload', 'Rule'] as const).map((b) => (
              <label key={b} className="flex items-center gap-1.5 text-sm">
                <input type="radio" name="push-basis" checked={form.basis === b} onChange={() => set({ basis: b })} data-dp-push-basis={b} />
                {t(`push.basis.${b}`)}
              </label>
            ))}
          </div>
          {form.basis === 'Lines' && (
            <Field label={t('push.editor.lines')} hint={t('push.editor.linesHint')}>
              <Textarea value={form.linesText} onChange={(e) => set({ linesText: e.target.value })} rows={6} dir="ltr" className="w-full font-mono" data-dp-push-lines="" />
            </Field>
          )}
          {form.basis === 'Upload' && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground">{t('push.upload.hint')}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" onClick={() => template.mutate()} disabled={template.isPending} data-dp-push-template="">
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  {t('push.upload.template')}
                </Button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm">
                  <Upload className="h-3.5 w-3.5" aria-hidden />
                  <span>{t('push.upload.choose')}</span>
                  <input
                    type="file"
                    accept=".xlsx,.csv"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (file) upload.mutate(file)
                    }}
                    data-dp-push-file=""
                  />
                </label>
                {upload.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                {form.uploaded && (
                  <span className="text-xs" data-dp-push-uploaded={form.uploaded.length}>
                    {t('push.upload.lines', { n: fsi(String(form.uploaded.length)) })}
                  </span>
                )}
              </div>
              {upload.isError && (
                <div className="flex flex-col gap-1.5" data-dp-push-upload-refusal={problems.length}>
                  <ErrorBanner className="p-2.5" title={t('push.upload.refusedTitle')} message={problems.length > 0 ? t('push.upload.rows', { n: problems.length }) : refusal(upload.error)} />
                  {problems.length > 0 && (
                    <div className="max-h-48 overflow-auto rounded-md border border-border">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                          <tr>
                            <th className={TH}>{t('push.upload.row')}</th>
                            <th className={TH}>{t('push.upload.field')}</th>
                            <th className={TH}>{t('push.upload.value')}</th>
                            <th className={TH}>{t('push.upload.message')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {problems.map((pr, i) => (
                            <tr key={`${pr.row}-${i}`} className="border-t border-border" data-dp-push-upload-row={pr.row}>
                              <td className={TD}>
                                <Ltr>{pr.row}</Ltr>
                              </td>
                              <td className={TD}>{t(`push.uploadField.${pr.field}`, { defaultValue: pr.field })}</td>
                              <td className={TD}>
                                <Ltr>{pr.value}</Ltr>
                              </td>
                              <td className={TD}>
                                <bdi>{pr.message}</bdi>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {form.basis === 'Rule' && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground" data-dp-push-matrix={matrix.data?.copy ? 'copy' : 'none'}>
                {matrix.data?.copy
                  ? t('push.rule.matrix', { night: fsi(stamp(matrix.data.copy.night).slice(0, 10)) })
                  : matrix.data
                    ? t('push.rule.noMatrix')
                    : ''}
              </p>
              <Field label={t('push.rule.items')} hint={t('push.rule.itemsHint')}>
                <Textarea value={form.ruleItemsText} onChange={(e) => set({ ruleItemsText: e.target.value })} rows={3} dir="ltr" className="w-full font-mono" data-dp-push-rule-items="" />
              </Field>
              <Field label={t('push.rule.unit')}>
                <Select value={form.ruleUnit} onChange={(e) => set({ ruleUnit: e.target.value as PushForm['ruleUnit'] })} data-dp-push-rule-unit="">
                  <option value="qty">{t('push.rule.unitQty')}</option>
                  <option value="packs">{t('push.rule.unitPacks')}</option>
                </Select>
              </Field>
              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-muted-foreground">{t('push.rule.clusters')}</span>
                <div className="flex flex-wrap gap-3">
                  {(matrix.data?.clusters ?? [1, 2, 3, 4, 5, 6]).map((c) => (
                    <label key={c} className="flex items-center gap-1 text-sm">
                      <input
                        type="checkbox"
                        checked={form.clusters.includes(c)}
                        onChange={(e) => set({ clusters: e.target.checked ? [...form.clusters, c] : form.clusters.filter((x) => x !== c) })}
                        data-dp-push-cluster={c}
                      />
                      <Ltr>{c}</Ltr>
                    </label>
                  ))}
                </div>
              </div>
              {(matrix.data?.regions.length ?? 0) > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-muted-foreground">{t('push.rule.regions')}</span>
                  <div className="flex flex-wrap gap-3">
                    {matrix.data!.regions.map((r) => (
                      <label key={r} className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={form.regions.includes(r)}
                          onChange={(e) => set({ regions: e.target.checked ? [...form.regions, r] : form.regions.filter((x) => x !== r) })}
                          data-dp-push-region={r}
                        />
                        <bdi>{r}</bdi>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <Field label={t('push.rule.stores')} hint={t('push.rule.storesHint')}>
                <Input value={form.storesText} onChange={(e) => set({ storesText: e.target.value })} dir="ltr" data-dp-push-rule-stores="" />
              </Field>
              <label className="flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={form.rangedOnly} onChange={(e) => set({ rangedOnly: e.target.checked })} data-dp-push-ranged="" />
                {t('push.rule.rangedOnly')}
              </label>
            </div>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-2 rounded-md border border-border p-2.5" data-dp-push-guards="">
          <legend className="px-1 text-xs font-semibold text-muted-foreground">{t('push.editor.guards')}</legend>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={form.skipBlocked} onChange={(e) => set({ skipBlocked: e.target.checked })} data-dp-push-guard="Blocked" />
            {t('push.guardOn.Blocked')}
          </label>
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={form.skipAboveCover} onChange={(e) => set({ skipAboveCover: e.target.checked })} data-dp-push-guard="Cover" />
              {t('push.guardOn.Cover')}
            </label>
            <Input
              value={form.ceilingText}
              placeholder={String(CEILING_DEFAULT)}
              inputMode="numeric"
              dir="ltr"
              onChange={(e) => set({ ceilingText: e.target.value })}
              disabled={!form.skipAboveCover}
              className="w-20"
              aria-label={t('push.editor.ceiling')}
              data-dp-push-ceiling-input=""
            />
            <span>{t('push.editor.days')}</span>
          </div>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={form.shelfMaximum} onChange={(e) => set({ shelfMaximum: e.target.checked })} data-dp-push-guard="Shelf" />
            {t('push.guardOn.Shelf')}
          </label>
          {form.shelfMaximum && (
            <Field label={t('push.editor.shelf')} hint={t('push.editor.shelfHint')}>
              <Textarea value={form.shelfText} onChange={(e) => set({ shelfText: e.target.value })} rows={2} dir="ltr" className="w-full font-mono" data-dp-push-shelf="" />
            </Field>
          )}
          {off.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-attention-800" data-dp-push-form-off={off.join(',')}>
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {t('push.editor.offHint')}
            </p>
          )}
        </fieldset>

        {save.isError && (
          <div data-dp-push-refusal={pushRefusalKey(save.error)?.replace('push.refusal.', '') ?? ''}>
            <ErrorBanner className="p-2.5" title={t('push.editor.refusedTitle')} message={refusal(save.error)} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" onClick={onClose} disabled={save.isPending} data-dp-push-close="">
            <X className="h-3.5 w-3.5" aria-hidden />
            {t('push.editor.close')}
          </Button>
          {block !== null && (
            <span className="text-xs text-muted-foreground" data-dp-push-block={block}>
              {t(`push.block.${block}`, { max: NAME_MAX, min: CEILING_MIN, ceilingMax: CEILING_MAX, reasonMax: REASON_MAX })}
            </span>
          )}
          <Button variant="secondary" className="ms-auto" onClick={() => preview.mutate(bodyText)} disabled={block !== null || preview.isPending} data-dp-push-preview="">
            {preview.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
            {t('push.editor.preview')}
          </Button>
          <Button
            onClick={() => {
              if (sending.current) return
              sending.current = true
              save.mutate()
            }}
            disabled={block !== null || save.isPending}
            data-dp-push-save=""
          >
            {save.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
            {t('push.editor.ask')}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t('push.editor.askHint')}</p>
      </section>

      <section className="flex min-w-0 flex-[3_1_32rem] flex-col gap-3" data-dp-push-preview-pane="">
        {preview.isError && (
          <div data-dp-push-refusal={pushRefusalKey(preview.error)?.replace('push.refusal.', '') ?? ''}>
            <ErrorBanner className="p-2.5" title={t('push.preview.refusedTitle')} message={refusal(preview.error)} />
          </div>
        )}
        {previewed ? (
          <Preview answer={previewed.answer} stale={stale} />
        ) : (
          <p className="rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">{t('push.preview.none')}</p>
        )}
      </section>
    </div>
  )
}

/** The plan as the guards see it today: the totals, summed from the rows under them, then a row per store and item. */
function Preview({ answer, stale }: { answer: PushResolution; stale: boolean }) {
  const { t } = useTranslation(NS)
  const rows = previewRows(answer)
  const totals = previewTotals(rows)
  // Units against the warehouse's stock, item by item, where the server read it; else the tile compares with units planned.
  const against = stockAgainst(rows, answer.warehouseStock)
  const short = against?.filter((a) => a.short > 0) ?? []
  // The result first after the store and item: the pane is narrower than the row, and the reader comes for the verdict.
  const columns = useMemo<ColDef<PushCheck>[]>(
    () => [
      { field: 'store', headerName: t('push.col.store'), width: 80, pinned: 'left' },
      { field: 'item', headerName: t('push.col.item'), width: 90 },
      {
        colId: 'result',
        headerName: t('push.col.result'),
        width: 310,
        cellRenderer: (p: { data?: PushCheck }) => {
          if (!p.data) return null
          const r = rowResult(p.data)
          return (
            <span data-dp-push-result={r.kind} title={r.reason ? t(`${RUNS}:reason.${r.reason}`, { defaultValue: r.reason }) : undefined}>
              <StatusBadge sev={resultSeverity(r.kind)}>
                {r.reason ? t(`${RUNS}:reason.${r.reason}`, { defaultValue: r.reason }) : t(`push.result.${r.kind}`)}
              </StatusBadge>
            </span>
          )
        },
      },
      { field: 'qty', headerName: t('push.col.push'), width: 80, type: 'numericColumn' },
      { field: 'plannedQty', headerName: t('push.col.planned'), width: 90, type: 'numericColumn' },
      {
        field: 'daysOfCover',
        headerName: t('push.col.daysOfCover'),
        width: 115,
        type: 'numericColumn',
        valueFormatter: (p) => (p.value === null || p.value === undefined ? t('push.preview.noSale') : n(Number(p.value))),
      },
      { field: 'stock', headerName: t('push.col.stock'), width: 80, type: 'numericColumn', valueFormatter: (p) => n(Number(p.value)) },
      { field: 'onTheWay', headerName: t('push.col.onTheWay'), width: 95, type: 'numericColumn', valueFormatter: (p) => n(Number(p.value)) },
      { field: 'averageSale', headerName: t('push.col.averageSale'), width: 105, type: 'numericColumn', valueFormatter: (p) => n(Number(p.value)) },
      { field: 'shelfMax', headerName: t('push.col.shelfMax'), width: 115, type: 'numericColumn', valueFormatter: (p) => (Number(p.value) > 0 ? n(Number(p.value)) : '') },
    ],
    [t],
  )

  return (
    <div className="flex flex-col gap-3" data-dp-push-preview-rows={rows.length}>
      {stale && (
        <p className="rounded-md border border-attention-border bg-attention-050 p-2 text-xs text-attention-800" data-dp-push-stale="">
          {t('push.preview.stale')}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-dp-push-totals="">
        <Tile value={totals.stores} label={t('push.preview.stores')} data="stores" />
        <Tile value={totals.getting} label={t('push.preview.getting')} data="getting" />
        <Tile value={totals.skipped} label={t('push.preview.skipped')} data="skipped" />
        <Tile value={totals.units} label={t('push.preview.units', { planned: fsi(n(totals.planned)) })} data="units" />
      </div>
      <PriorityLine priority={warehousePriority(answer)} />
      {against && against.length > 0 && (
        <div className="flex flex-col gap-1.5" data-dp-push-stock={short.length > 0 ? 'short' : 'enough'}>
          {short.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-attention-800" data-dp-push-stock-short={short.map((a) => a.item).join(',')}>
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {t('push.preview.stockShort', { n: fsi(String(short.length)) })}
            </p>
          )}
          <div className="max-h-40 overflow-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className={TH}>{t('push.col.item')}</th>
                  <th className={TH}>{t('push.preview.toSend')}</th>
                  <th className={TH}>{t('push.preview.warehouseStock')}</th>
                  <th className={TH}>{t('push.preview.short')}</th>
                </tr>
              </thead>
              <tbody>
                {against.map((a) => (
                  <tr key={a.item} className="border-t border-border" data-dp-push-stock-item={a.item}>
                    <td className={TD}>
                      <Ltr>{a.item}</Ltr>
                    </td>
                    <td className={TD}>
                      <Ltr>{n(a.units)}</Ltr>
                    </td>
                    <td className={TD}>{a.stock === null ? t('push.preview.stockUnknown') : <Ltr>{n(a.stock)}</Ltr>}</td>
                    <td className={`${TD} ${a.short > 0 ? 'font-semibold text-attention-800' : ''}`}>{a.short > 0 ? <Ltr>{n(a.short)}</Ltr> : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {totals.reduced > 0 && (
        <p className="text-xs text-muted-foreground" data-dp-push-reduced={totals.reduced}>
          {t('push.preview.reduced', { n: fsi(String(totals.reduced)) })}
        </p>
      )}
      <div className="h-[24rem] w-full" data-dp-push-preview-grid="">
        <AgGridReact<PushCheck>
          theme={omsGridTheme}
          rowData={rows}
          columnDefs={columns}
          defaultColDef={DEFAULT_COL_DEF as ColDef<PushCheck>}
          rowHeight={OMS_GRID_ROW_HEIGHT}
          headerHeight={OMS_GRID_HEADER_HEIGHT}
          animateRows={false}
          getRowId={(p) => `${p.data.store}|${p.data.item}`}
        />
      </div>
      <p className="text-xs text-muted-foreground">{t('push.preview.again')}</p>
    </div>
  )
}

function Tile({ value, label, data }: { value: number; label: string; data: string }) {
  return (
    <div className="flex flex-col rounded-lg border border-border p-2.5" data-dp-push-tile={data}>
      <b className="text-lg" data-dp-push-tile-value={value}>
        <Ltr>{n(value)}</Ltr>
      </b>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

// ---- measured ----------------------------------------------------------------------------------------------------------

/** Earlier pushes, each with the share of its quantity sold within eight weeks of arriving. */
function Measured() {
  const { t } = useTranslation(NS)
  const [warehouse, setWarehouse] = useState('')
  const [reading, setReading] = useState('')
  const query = { warehouse: warehouse.trim().toUpperCase(), reading }
  const list = useQuery({ queryKey: [...PUSHES_KEY, 'measures', query], queryFn: () => pushesApi.measures(query), retry: false })
  const columns = useMemo<ColDef<PushMeasure>[]>(
    () => [
      { field: 'name', headerName: t('push.measured.col.name'), flex: 1, minWidth: 180 },
      { field: 'warehouse', headerName: t('push.measured.col.warehouse'), width: 110 },
      { field: 'drawnTime', headerName: t('push.measured.col.drawn'), width: 120, valueFormatter: (p) => stamp(String(p.value ?? '')).slice(0, 10) },
      {
        colId: 'window',
        headerName: t('push.measured.col.window'),
        width: 190,
        valueGetter: (p) => (p.data ? formatRange(stamp(p.data.measureFrom).slice(0, 10), stamp(p.data.measureTo).slice(0, 10)) : ''),
      },
      { field: 'stores', headerName: t('push.measured.col.stores'), width: 90, type: 'numericColumn' },
      { field: 'unitsSent', headerName: t('push.measured.col.sent'), width: 110, type: 'numericColumn', valueFormatter: (p) => n(Number(p.value)) },
      { field: 'unitsSold', headerName: t('push.measured.col.sold'), width: 110, type: 'numericColumn', valueFormatter: (p) => n(Number(p.value)) },
      { field: 'share', headerName: t('push.measured.col.share'), width: 150, type: 'numericColumn', valueFormatter: (p) => `${sharePercent(Number(p.value))}%` },
      {
        field: 'reading',
        headerName: t('push.measured.col.reading'),
        width: 190,
        cellRenderer: (p: { data?: PushMeasure }) =>
          p.data ? <StatusBadge sev={readingSeverity(p.data.reading)}>{t(`push.reading.${p.data.reading}`, { defaultValue: p.data.reading })}</StatusBadge> : null,
      },
    ],
    [t],
  )
  const off = list.error instanceof ApiError && list.error.statusCode === 404
  const page = list.data
  return (
    <div className="flex flex-col gap-3" data-dp-push-measured="">
      <p className="text-sm text-muted-foreground">
        {t('push.measured.hint', { threshold: fsi(sharePercent(page?.threshold ?? 0.5)) })}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('push.list.warehouse')}>
          <Input value={warehouse} onChange={(e) => setWarehouse(e.target.value)} placeholder={t('push.list.allWarehouses')} className="w-32" />
        </Field>
        <Field label={t('push.measured.reading')}>
          <Select value={reading} onChange={(e) => setReading(e.target.value)} data-dp-push-filter-reading="">
            <option value="">{t('push.measured.allReadings')}</option>
            {PUSH_READINGS.map((r) => (
              <option key={r} value={r}>
                {t(`push.reading.${r}`)}
              </option>
            ))}
          </Select>
        </Field>
        {page?.status && (
          <span className="text-xs text-muted-foreground" data-dp-push-measure-status={page.status}>
            {t(`push.measureStatus.${page.status}`, { defaultValue: page.status })}
            {page.error && ` · ${page.error}`}
          </span>
        )}
      </div>
      {off ? (
        <p className="rounded-md border border-border p-2.5 text-sm">{t('push.off')}</p>
      ) : list.isError ? (
        <ErrorBanner className="p-2.5" title={t('push.measured.failedTitle')} message={apiErrorMessage(list.error, t('push.failed'))} />
      ) : page && page.plans.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-dp-push-measured-empty="">
          {t('push.measured.empty')}
        </p>
      ) : (
        <div className="h-[20rem] w-full" data-dp-push-measured-grid="">
          <AgGridReact<PushMeasure>
            theme={omsGridTheme}
            rowData={page?.plans ?? []}
            columnDefs={columns}
            defaultColDef={DEFAULT_COL_DEF as ColDef<PushMeasure>}
            rowHeight={OMS_GRID_ROW_HEIGHT}
            headerHeight={OMS_GRID_HEADER_HEIGHT}
            animateRows={false}
            getRowId={(p) => p.data.pushPlanId}
          />
        </div>
      )}
    </div>
  )
}

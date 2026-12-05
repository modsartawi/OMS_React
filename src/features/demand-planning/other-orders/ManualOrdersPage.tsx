import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef, GetRowIdParams } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { Check, Loader2, Pencil, Plus, Send, X } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import { EXTRA_ORDER_STATES, type ExtraOrder, type ExtraOrderLine } from '@/core/models/demand-planning-other-orders'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import { useSession } from '@/core/session'
import { OMS_GRID_HEADER_HEIGHT, OMS_GRID_ROW_HEIGHT, omsGridTheme } from '@/core/theme/ag-grid-theme'
import { OMS_GRID_BASE_COL_DEF } from '@/core/theme/grid-base'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import Textarea from '@/core/ui/Textarea'
import { formatPair, fsi } from '@/core/util/bidi'
import { canApproveOtherOrders, canEnterOtherOrders, canViewOtherOrders } from './access'
import { OTHER_ORDERS_KEY, otherOrdersApi } from './api'
import { actionsOf, draftBlock, lineWhere, linesText, parseLines, REASON_MAX, stamp } from './manual'

const NS = 'demand-planning-other-orders'

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/**
 * Demand planning — manual orders (oms 1035, BackOffice spec 4716 / 4738): a planner enters lines (store, item, quantity)
 * with a reason and sends them for approval; another planner approves or cancels; once approved, each line is drawn into its
 * store's next release (with the same stock check, sharing rule and wave code as the regular order), and the page shows the
 * run it went into, or that it is waiting for that release.
 *
 * Behind `DemandPlanningOtherOrders:03`; enter, change and cancel with `:01`; approve with `:02`, never by the order's author
 * (the doors check again).
 */
export default function ManualOrdersPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewOtherOrders} ns={NS} title={t('title')} subtitle={t('subtitle')}>
      <ManualOrders />
    </ScreenGate>
  )
}

const stateSeverity = (state: string): Severity =>
  state === 'Approved' ? 'go' : state === 'Drawn' ? 'ok' : state === 'Cancelled' ? 'mute' : 'warn'

function Grid<T>({
  rows,
  columns,
  rowId,
  height,
  marker,
  onRowClicked,
}: {
  rows: T[]
  columns: ColDef<T>[]
  rowId: (row: T) => string
  height: string
  marker: Record<string, string>
  onRowClicked?: (row: T) => void
}) {
  return (
    <div className={`${height} w-full`} {...marker}>
      <AgGridReact<T>
        theme={omsGridTheme}
        rowData={rows}
        columnDefs={columns}
        defaultColDef={DEFAULT_COL_DEF as ColDef<T>}
        rowHeight={OMS_GRID_ROW_HEIGHT}
        headerHeight={OMS_GRID_HEADER_HEIGHT}
        tooltipShowDelay={500}
        animateRows={false}
        getRowId={(p: GetRowIdParams<T>) => rowId(p.data)}
        onRowClicked={onRowClicked ? (e) => e.data && onRowClicked(e.data) : undefined}
      />
    </div>
  )
}

type Editing = { mode: 'new' } | { mode: 'edit'; order: ExtraOrder } | null

function ManualOrders() {
  const { t } = useTranslation(NS)
  const permissions = usePermissions()
  const canEnter = canEnterOtherOrders(permissions)
  const [state, setState] = useState('')
  const [warehouse, setWarehouse] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing>(null)
  const query = { state, warehouse: warehouse.trim().toUpperCase() }
  const list = useQuery({
    queryKey: [...OTHER_ORDERS_KEY, 'manual', query],
    queryFn: () => otherOrdersApi.manualList(query),
    retry: false,
  })
  const off = list.error instanceof ApiError && list.error.statusCode === 404

  const columns = useMemo<ColDef<ExtraOrder>[]>(
    () => [
      { field: 'addedTime', headerName: t('list.col.added'), width: 140, valueFormatter: (p) => stamp(String(p.value ?? '')) },
      {
        field: 'warehouse',
        headerName: t('list.col.warehouse'),
        width: 120,
        valueFormatter: (p) => (p.data ? formatPair(p.data.warehouse, p.data.storageLocation) : String(p.value ?? '')),
      },
      {
        field: 'state',
        headerName: t('list.col.state'),
        width: 170,
        cellRenderer: (p: { data?: ExtraOrder }) =>
          p.data ? <StatusBadge sev={stateSeverity(p.data.state)}>{t(`state.${p.data.state}`, { defaultValue: p.data.state })}</StatusBadge> : null,
      },
      { field: 'author', headerName: t('list.col.author'), width: 130 },
      { field: 'approvedBy', headerName: t('list.col.approvedBy'), width: 130 },
      { field: 'lineCount', headerName: t('list.col.lines'), width: 90, type: 'numericColumn' },
      { field: 'units', headerName: t('list.col.units'), width: 90, type: 'numericColumn' },
      { field: 'drawnLines', headerName: t('list.col.drawn'), width: 120, type: 'numericColumn' },
      { field: 'reason', headerName: t('list.col.reason'), flex: 1, minWidth: 200, tooltipField: 'reason' },
    ],
    [t],
  )

  const orders = list.data?.orders ?? []
  return (
    <div className="flex flex-col gap-3" data-dp-manual="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('list.state')}>
          <Select value={state} onChange={(e) => setState(e.target.value)} data-dp-manual-state="">
            <option value="">{t('list.allStates')}</option>
            {EXTRA_ORDER_STATES.map((s) => (
              <option key={s} value={s}>
                {t(`state.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('list.warehouse')}>
          <Input
            value={warehouse}
            onChange={(e) => setWarehouse(e.target.value)}
            placeholder={t('list.allWarehouses')}
            className="w-32"
            data-dp-manual-warehouse=""
          />
        </Field>
        {list.data && (
          <span className="text-xs text-muted-foreground">
            {list.data.total > orders.length
              ? t('list.more', { shown: fsi(String(orders.length)), total: fsi(String(list.data.total)) })
              : t('list.count', { n: fsi(String(list.data.total)) })}
          </span>
        )}
        {canEnter && !off && (
          <Button
            className="ms-auto"
            onClick={() => {
              setEditing({ mode: 'new' })
              setPicked(null)
            }}
            disabled={editing?.mode === 'new'}
            data-dp-manual-new=""
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('list.new')}
          </Button>
        )}
      </div>

      {off ? (
        <p className="rounded-md border border-border p-2.5 text-sm" data-dp-manual-off="">
          {t('list.off')}
        </p>
      ) : (
        <>
          {list.isError && <ErrorBanner className="p-2.5" title={t('list.failedTitle')} message={apiErrorMessage(list.error, t('list.failed'))} />}
          {list.data && orders.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-dp-manual-empty="">
              {t('list.empty')}
            </p>
          ) : (
            <Grid
              rows={orders}
              columns={columns}
              rowId={(o) => o.extraOrderId}
              height="h-[16rem]"
              marker={{ 'data-dp-manual-orders': '' }}
              onRowClicked={(o) => {
                setPicked(o.extraOrderId)
                setEditing(null)
              }}
            />
          )}
        </>
      )}

      {editing ? (
        <Editor
          key={editing.mode === 'edit' ? editing.order.extraOrderId : 'new'}
          editing={editing}
          onDone={(saved) => {
            setEditing(null)
            setPicked(saved ? saved.extraOrderId : null)
          }}
        />
      ) : picked ? (
        <Detail key={picked} orderId={picked} onEdit={(order) => setEditing({ mode: 'edit', order })} />
      ) : (
        !off && orders.length > 0 && <p className="text-sm text-muted-foreground">{t('list.pick')}</p>
      )}
    </div>
  )
}

/** A new order, or a draft changed: the warehouse, the reason and the pasted lines; Send asks for approval. */
function Editor({ editing, onDone }: { editing: NonNullable<Editing>; onDone: (saved: ExtraOrder | null) => void }) {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const from = editing.mode === 'edit' ? editing.order : null
  const [warehouse, setWarehouse] = useState(from?.warehouse ?? '')
  const [storageLocation, setStorageLocation] = useState(from?.storageLocation ?? '')
  const [reason, setReason] = useState(from?.reason ?? '')
  const [text, setText] = useState(from ? linesText(from.lines) : '')
  // A double click lands both clicks before React re-renders the button disabled: one press sends one order.
  const sending = useRef(false)
  const parsed = useMemo(() => parseLines(text), [text])
  const block = draftBlock({ warehouse, reason, text })
  const units = parsed.lines.reduce((sum, l) => sum + l.qty, 0)

  const saved = useMutation({
    mutationFn: () => {
      const body = {
        warehouse: warehouse.trim().toUpperCase(),
        storageLocation: storageLocation.trim().toUpperCase(),
        reason: reason.trim(),
        reasonCode: '',
        lines: parsed.lines,
      }
      return from ? otherOrdersApi.update(from.extraOrderId, body) : otherOrdersApi.create(body)
    },
    onError: () => {
      sending.current = false
    },
    onSuccess: (order) => {
      queryClient.setQueryData([...OTHER_ORDERS_KEY, 'one', order.extraOrderId], order)
      void queryClient.invalidateQueries({ queryKey: [...OTHER_ORDERS_KEY, 'manual'] })
      notify.success(t(from ? 'editor.saved' : 'editor.sent'))
      onDone(order)
    },
  })

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3" data-dp-manual-editor={editing.mode}>
      <h3 className="text-sm font-semibold">
        {from ? t('editor.editTitle') : t('editor.newTitle')}
        {from && (
          <>
            {' · '}
            <Ltr>{from.extraOrderId}</Ltr>
          </>
        )}
      </h3>
      <div className="flex flex-wrap items-start gap-3">
        <Field label={t('editor.warehouse')}>
          <Input value={warehouse} maxLength={10} onChange={(e) => setWarehouse(e.target.value)} className="w-32" data-dp-manual-wh="" />
        </Field>
        <Field label={t('editor.storageLocation')} hint={t('editor.storageLocationHint')}>
          <Input
            value={storageLocation}
            maxLength={10}
            onChange={(e) => setStorageLocation(e.target.value)}
            className="w-32"
            data-dp-manual-sloc=""
          />
        </Field>
      </div>
      <Field label={t('editor.reason')} hint={t('editor.reasonHint')}>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={REASON_MAX} className="w-full" data-dp-manual-reason="" />
      </Field>
      <Field label={t('editor.lines')} hint={t('editor.linesHint')}>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          dir="ltr"
          className="w-full font-mono"
          data-dp-manual-lines=""
        />
      </Field>
      <p className="text-xs text-muted-foreground" data-dp-manual-count="">
        {t('editor.count', { lines: fsi(String(parsed.lines.length)), units: fsi(String(units)) })}
      </p>
      {parsed.bad.length > 0 && (
        <p className="text-xs text-danger-800" data-dp-manual-bad="">
          {t('editor.badRows', { rows: fsi(parsed.bad.slice(0, 30).join(', ')) })}
        </p>
      )}
      {parsed.duplicates.length > 0 && (
        <p className="text-xs text-danger-800" data-dp-manual-dup="">
          {t('editor.duplicateRows', { rows: fsi(parsed.duplicates.slice(0, 30).join(', ')) })}
        </p>
      )}
      {saved.isError && <ErrorBanner className="p-2.5" title={t('editor.refusedTitle')} message={apiErrorMessage(saved.error, t('detail.failed'))} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => onDone(from)} disabled={saved.isPending} data-dp-manual-close="">
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('editor.close')}
        </Button>
        {block !== null && (
          <span className="text-xs text-muted-foreground" data-dp-manual-block={block}>
            {t(`editor.block.${block}`)}
          </span>
        )}
        <Button
          className="ms-auto"
          onClick={() => {
            if (sending.current) return
            sending.current = true
            saved.mutate()
          }}
          disabled={block !== null || saved.isPending}
          data-dp-manual-send=""
        >
          {saved.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {from ? t('editor.save') : t('editor.send')}
        </Button>
      </div>
    </section>
  )
}

/** One order: who entered and approved it, why, what the reader may do, and where each line is. */
function Detail({ orderId, onEdit }: { orderId: string; onEdit: (order: ExtraOrder) => void }) {
  const { t } = useTranslation(NS)
  const permissions = usePermissions()
  const user = useSession((s) => s.userId) ?? ''
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const one = useQuery({
    queryKey: [...OTHER_ORDERS_KEY, 'one', orderId],
    queryFn: () => otherOrdersApi.one(orderId),
    retry: false,
  })
  const done = (key: string) => (order: ExtraOrder) => {
    setAsking(false)
    queryClient.setQueryData([...OTHER_ORDERS_KEY, 'one', orderId], order)
    void queryClient.invalidateQueries({ queryKey: [...OTHER_ORDERS_KEY, 'manual'] })
    notify.success(t(key))
  }
  const approved = useMutation({ mutationFn: () => otherOrdersApi.approve(orderId), onSuccess: done('detail.approved') })
  const cancelled = useMutation({ mutationFn: () => otherOrdersApi.cancel(orderId), onSuccess: done('detail.cancelled') })

  const columns = useMemo<ColDef<ExtraOrderLine>[]>(
    () => [
      { field: 'lineNumber', headerName: t('detail.col.line'), width: 70, type: 'numericColumn' },
      { field: 'store', headerName: t('detail.col.store'), width: 90 },
      { field: 'item', headerName: t('detail.col.item'), width: 100 },
      { field: 'description', headerName: t('detail.col.description'), width: 180, tooltipField: 'description' },
      { field: 'qty', headerName: t('detail.col.qty'), width: 100, type: 'numericColumn' },
      {
        colId: 'where',
        headerName: t('detail.col.where'),
        flex: 1,
        minWidth: 420,
        tooltipValueGetter: (p) => {
          if (!p.data || !one.data) return ''
          const w = lineWhere(one.data, p.data)
          return w.kind === 'drawn' ? t('where.drawn', { run: w.runId, when: w.when }) : t(`where.${w.kind}`)
        },
        cellRenderer: (p: { data?: ExtraOrderLine }) => {
          const order = one.data
          if (!p.data || !order) return null
          const w = lineWhere(order, p.data)
          if (w.kind !== 'drawn') return <span data-dp-line-where={w.kind}>{t(`where.${w.kind}`)}</span>
          // The run's release page: the line in the file with the run's other lines.
          return (
            <Link
              to={`/demand-planning/runs/${encodeURIComponent(w.runId)}/release`}
              className="text-primary hover:underline"
              data-dp-line-where="drawn"
            >
              {/* A cell's text carries no fsi() (it reaches Ctrl+C): the run and the day are isolated by <Trans> slots. */}
              <Trans t={t} i18nKey="where.drawnSlots" values={{ run: w.runId, when: w.when }} components={{ r: <Ltr />, w: <Ltr /> }} />
            </Link>
          )
        },
      },
      {
        field: 'outcome',
        headerName: t('detail.col.outcome'),
        width: 160,
        valueFormatter: (p) => (p.value ? t(`demand-planning-runs:outcome.${String(p.value)}`, { defaultValue: String(p.value) }) : ''),
      },
      {
        field: 'sentQty',
        headerName: t('detail.col.sentQty'),
        width: 90,
        type: 'numericColumn',
        valueFormatter: (p) => (p.data?.drawnRunId ? String(p.value ?? '') : ''),
      },
      {
        field: 'reason',
        headerName: t('detail.col.reason'),
        width: 200,
        valueFormatter: (p) => (p.value ? t(`demand-planning-runs:reason.${String(p.value)}`, { defaultValue: String(p.value) }) : ''),
      },
    ],
    [t, one.data],
  )

  if (one.isError) return <ErrorBanner className="p-2.5" title={t('list.failedTitle')} message={apiErrorMessage(one.error, t('list.failed'))} />
  if (!one.data) return <p className="text-sm text-muted-foreground">{t('detail.loading')}</p>
  const o = one.data
  const can = actionsOf(o, user, { canEnter: canEnterOtherOrders(permissions), canApprove: canApproveOtherOrders(permissions) })
  const own = o.state === 'Draft' && o.author.trim().toLowerCase() === user.trim().toLowerCase()
  const busy = approved.isPending || cancelled.isPending
  const error = approved.error ?? cancelled.error

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3" data-dp-manual-order={o.extraOrderId}>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold">{t('detail.heading', { id: fsi(o.extraOrderId) })}</h3>
        <StatusBadge sev={stateSeverity(o.state)}>{t(`state.${o.state}`, { defaultValue: o.state })}</StatusBadge>
        <span className="text-xs text-muted-foreground">
          {o.storageLocation ? (
            <Ltr>{formatPair(o.warehouse, o.storageLocation)}</Ltr>
          ) : (
            <>
              <Ltr>{o.warehouse}</Ltr> · {t('detail.storageLocationAny')}
            </>
          )}
        </span>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {can.edit && (
            <Button variant="secondary" onClick={() => onEdit(o)} disabled={busy} data-dp-manual-edit="">
              <Pencil className="h-3.5 w-3.5" aria-hidden />
              {t('detail.edit')}
            </Button>
          )}
          {can.cancel &&
            (asking ? (
              <>
                <span className="text-sm">{t('detail.cancelAsk')}</span>
                <Button variant="danger" onClick={() => cancelled.mutate()} disabled={busy} data-dp-manual-cancel-yes="">
                  {cancelled.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                  {t('detail.yes')}
                </Button>
                <Button variant="ghost" onClick={() => setAsking(false)} disabled={busy}>
                  {t('detail.no')}
                </Button>
              </>
            ) : (
              <Button variant="danger-outlined" onClick={() => setAsking(true)} disabled={busy} data-dp-manual-cancel="">
                <X className="h-3.5 w-3.5" aria-hidden />
                {t('detail.cancel')}
              </Button>
            ))}
          {can.approve && (
            <Button onClick={() => approved.mutate()} disabled={busy || approved.isSuccess} data-dp-manual-approve="">
              {approved.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
              {t('detail.approve')}
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('detail.by', { author: fsi(o.author), at: fsi(stamp(o.addedTime)) })}
        {o.approvedBy && <> · {t('detail.approvedBy', { by: fsi(o.approvedBy), at: fsi(stamp(o.approvedTime)) })}</>}
        {o.cancelledBy && <> · {t('detail.cancelledBy', { by: fsi(o.cancelledBy), at: fsi(stamp(o.cancelledTime)) })}</>}
      </p>
      {own && (
        <p className="text-xs text-muted-foreground" data-dp-manual-own="">
          {t('detail.own')}
        </p>
      )}
      <p className="whitespace-pre-wrap text-sm" dir="auto" data-dp-manual-reason-text="">
        {o.reason}
      </p>
      {error && <ErrorBanner className="p-2.5" title={t('detail.refusedTitle')} message={apiErrorMessage(error, t('detail.failed'))} />}
      <Grid rows={o.lines} columns={columns} rowId={(l) => l.extraLineId} height="h-[22rem]" marker={{ 'data-dp-manual-lines-grid': '' }} />
    </section>
  )
}

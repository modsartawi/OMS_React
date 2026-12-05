import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { Check, Flag, Loader2, PackageCheck, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import { OPENING_STATES, type OpeningLine, type OpeningOrder } from '@/core/models/demand-planning-opening'
import type { ExtraOrder } from '@/core/models/demand-planning-other-orders'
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
import { TD, TH } from '@/core/ui/sheet-table'
import { fsi } from '@/core/util/bidi'
import { canApproveOpening, canEnterOpening, canViewOpening } from './access'
import { stamp } from './manual'
import { OPENING_KEY, openingApi } from './opening-api'
import {
  byCategory,
  chosenReleasable,
  daysCovered,
  lineStatus,
  MAX_COVER_DAYS,
  orderActions,
  partActions,
  partNumber,
  qtyBlock,
  refusalKey,
  releasable,
  skipReasonKey,
} from './opening'

const NS = 'demand-planning-other-orders'
/** The release's own words for why a line was skipped or reduced (`reason.*`). */
const RUNS = 'demand-planning-runs'

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/**
 * Demand planning — a new store's opening order (oms 1037, BackOffice spec 4716 / 4742): a planner builds the order from the
 * store's cluster (the cluster's items the store's grades take, at the cluster's average sale times the cover days, in whole
 * packs), changes or removes lines by category, and releases it in parts — a category, or chosen lines. Each part is an extra
 * order of type Opening that another planner approves; it is then drawn into the store's next release. A line in a part
 * cannot be chosen for another. Finishing the order hands the store to the regular order.
 *
 * Behind `DemandPlanningOpening:03`; build, change, release, cancel and finish with `:01`; approve a part with `:02`, never
 * its author (the doors check again). A store with sales history is refused (`DP-OPEN-HISTORY`): the page says so.
 */
export default function OpeningOrdersPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewOpening} ns={NS} keyPrefix="opening.access" title={t('opening.title')} subtitle={t('opening.subtitle')}>
      <OpeningOrders />
    </ScreenGate>
  )
}

const orderSeverity = (state: string): Severity => (state === 'Open' ? 'go' : 'mute')
const partSeverity = (state: string): Severity =>
  state === 'Approved' ? 'go' : state === 'Drawn' ? 'ok' : state === 'Cancelled' ? 'mute' : 'warn'

/** A refusal in the reader's language when the page knows its code, else the server's sentence. */
function useRefusal() {
  const { t } = useTranslation(NS)
  return (err: unknown): string => {
    const key = refusalKey(err)
    return key ? t(key) : apiErrorMessage(err, t('opening.detail.failed'))
  }
}

const qtyText = (n: number) => (Number.isFinite(n) ? String(n) : '')

function OpeningOrders() {
  const { t } = useTranslation(NS)
  const canEnter = canEnterOpening(usePermissions())
  const [store, setStore] = useState('')
  const [state, setState] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [building, setBuilding] = useState(false)
  const query = { store: store.trim().toUpperCase(), state }
  const list = useQuery({
    queryKey: [...OPENING_KEY, 'list', query],
    queryFn: () => openingApi.list(query),
    retry: false,
  })
  const off = list.error instanceof ApiError && list.error.statusCode === 404

  const columns = useMemo<ColDef<OpeningOrder>[]>(
    () => [
      { field: 'addedTime', headerName: t('opening.list.col.added'), width: 140, valueFormatter: (p) => stamp(String(p.value ?? '')) },
      { field: 'store', headerName: t('opening.list.col.store'), width: 100 },
      { field: 'warehouse', headerName: t('opening.list.col.warehouse'), width: 110 },
      { field: 'cluster', headerName: t('opening.list.col.cluster'), width: 110 },
      {
        field: 'state',
        headerName: t('opening.list.col.state'),
        width: 130,
        cellRenderer: (p: { data?: OpeningOrder }) =>
          p.data ? (
            <StatusBadge sev={orderSeverity(p.data.state)}>{t(`opening.state.${p.data.state}`, { defaultValue: p.data.state })}</StatusBadge>
          ) : null,
      },
      { field: 'lineCount', headerName: t('opening.list.col.lines'), width: 90, type: 'numericColumn' },
      { field: 'units', headerName: t('opening.list.col.units'), width: 100, type: 'numericColumn' },
      { field: 'releasedLines', headerName: t('opening.list.col.released'), width: 130, type: 'numericColumn' },
      { field: 'author', headerName: t('opening.list.col.author'), flex: 1, minWidth: 130 },
    ],
    [t],
  )

  const orders = list.data?.orders ?? []
  return (
    <div className="flex flex-col gap-3" data-dp-open="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('opening.list.store')}>
          <Input value={store} onChange={(e) => setStore(e.target.value)} placeholder={t('opening.list.allStores')} className="w-32" data-dp-open-filter-store="" />
        </Field>
        <Field label={t('opening.list.state')}>
          <Select value={state} onChange={(e) => setState(e.target.value)} data-dp-open-filter-state="">
            <option value="">{t('opening.list.allStates')}</option>
            {OPENING_STATES.map((s) => (
              <option key={s} value={s}>
                {t(`opening.state.${s}`)}
              </option>
            ))}
          </Select>
        </Field>
        {list.data && (
          <span className="text-xs text-muted-foreground">
            {list.data.total > orders.length
              ? t('opening.list.more', { shown: fsi(String(orders.length)), total: fsi(String(list.data.total)) })
              : t('opening.list.count', { n: fsi(String(list.data.total)) })}
          </span>
        )}
        {canEnter && !off && (
          <Button
            className="ms-auto"
            onClick={() => {
              setBuilding(true)
              setPicked(null)
            }}
            disabled={building}
            data-dp-open-new=""
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            {t('opening.list.new')}
          </Button>
        )}
      </div>

      {off ? (
        <p className="rounded-md border border-border p-2.5 text-sm" data-dp-open-off="">
          {t('opening.list.off')}
        </p>
      ) : (
        <>
          {list.isError && (
            <ErrorBanner className="p-2.5" title={t('opening.list.failedTitle')} message={apiErrorMessage(list.error, t('opening.detail.failed'))} />
          )}
          {list.data && orders.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-dp-open-empty="">
              {t('opening.list.empty')}
            </p>
          ) : (
            <div className="h-[14rem] w-full" data-dp-open-orders="">
              <AgGridReact<OpeningOrder>
                theme={omsGridTheme}
                rowData={orders}
                columnDefs={columns}
                defaultColDef={DEFAULT_COL_DEF as ColDef<OpeningOrder>}
                rowHeight={OMS_GRID_ROW_HEIGHT}
                headerHeight={OMS_GRID_HEADER_HEIGHT}
                animateRows={false}
                getRowId={(p) => p.data.openingOrderId}
                onRowClicked={(e) => {
                  if (!e.data) return
                  setPicked(e.data.openingOrderId)
                  setBuilding(false)
                }}
              />
            </div>
          )}
        </>
      )}

      {building ? (
        <Generate
          onDone={(built) => {
            setBuilding(false)
            if (built) setPicked(built.openingOrderId)
          }}
        />
      ) : picked ? (
        <Detail key={picked} openingId={picked} />
      ) : (
        !off && orders.length > 0 && <p className="text-sm text-muted-foreground">{t('opening.list.pick')}</p>
      )}
    </div>
  )
}

/** The store, its supplying warehouse and the cover days; Build asks the server to make the order from the store's cluster. */
function Generate({ onDone }: { onDone: (built: OpeningOrder | null) => void }) {
  const { t } = useTranslation(NS)
  const refusal = useRefusal()
  const queryClient = useQueryClient()
  const [store, setStore] = useState('')
  const [warehouse, setWarehouse] = useState('')
  const [cover, setCover] = useState('')
  // A double click lands both clicks before React re-renders the button disabled: one press builds one order.
  const sending = useRef(false)
  const coverDays = cover.trim() === '' ? 0 : Number(cover)
  const block =
    store.trim() === ''
      ? 'store'
      : warehouse.trim() === ''
        ? 'warehouse'
        : !Number.isInteger(coverDays) || coverDays < 0 || coverDays > MAX_COVER_DAYS
          ? 'cover'
          : null

  const built = useMutation({
    mutationFn: () => openingApi.generate({ store: store.trim().toUpperCase(), warehouse: warehouse.trim().toUpperCase(), coverDays }),
    onError: () => {
      sending.current = false
    },
    onSuccess: (order) => {
      queryClient.setQueryData([...OPENING_KEY, 'one', order.openingOrderId], order)
      void queryClient.invalidateQueries({ queryKey: [...OPENING_KEY, 'list'] })
      notify.success(t('opening.generate.built'))
      onDone(order)
    },
  })

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3" data-dp-open-generate="">
      <h3 className="text-sm font-semibold">{t('opening.generate.title')}</h3>
      <p className="text-xs text-muted-foreground">{t('opening.generate.hint')}</p>
      <div className="flex flex-wrap items-start gap-3">
        <Field label={t('opening.generate.store')}>
          <Input value={store} maxLength={30} onChange={(e) => setStore(e.target.value)} className="w-32" data-dp-open-store="" />
        </Field>
        <Field label={t('opening.generate.warehouse')}>
          <Input value={warehouse} maxLength={10} onChange={(e) => setWarehouse(e.target.value)} className="w-32" data-dp-open-wh="" />
        </Field>
        <Field label={t('opening.generate.coverDays')} hint={t('opening.generate.coverHint')}>
          <Input value={cover} inputMode="numeric" onChange={(e) => setCover(e.target.value)} className="w-24" dir="ltr" data-dp-open-cover="" />
        </Field>
      </div>
      {built.isError && (
        <div data-dp-open-refusal={refusalKey(built.error)?.replace('opening.refusal.', '') ?? ''}>
          <ErrorBanner className="p-2.5" title={t('opening.generate.refusedTitle')} message={refusal(built.error)} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => onDone(null)} disabled={built.isPending} data-dp-open-close="">
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('opening.generate.close')}
        </Button>
        {block !== null && (
          <span className="text-xs text-muted-foreground" data-dp-open-block={block}>
            {t(`opening.generate.block.${block}`, { max: fsi(String(MAX_COVER_DAYS)) })}
          </span>
        )}
        <Button
          className="ms-auto"
          onClick={() => {
            if (sending.current) return
            sending.current = true
            built.mutate()
          }}
          disabled={block !== null || built.isPending}
          data-dp-open-build=""
        >
          {built.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <PackageCheck className="h-3.5 w-3.5" aria-hidden />}
          {t('opening.generate.build')}
        </Button>
      </div>
    </section>
  )
}

/** One opening order: how it was built, its parts, and its lines by category, each chosen, changed, removed or released. */
function Detail({ openingId }: { openingId: string }) {
  const { t } = useTranslation(NS)
  const refusal = useRefusal()
  const permissions = usePermissions()
  const user = useSession((s) => s.userId) ?? ''
  const queryClient = useQueryClient()
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [finishing, setFinishing] = useState(false)
  const one = useQuery({
    queryKey: [...OPENING_KEY, 'one', openingId],
    queryFn: () => openingApi.one(openingId),
    retry: false,
  })
  const write = useMutation({
    mutationFn: (run: () => Promise<OpeningOrder>) => run(),
    onSuccess: (order) => {
      queryClient.setQueryData([...OPENING_KEY, 'one', openingId], order)
      void queryClient.invalidateQueries({ queryKey: [...OPENING_KEY, 'list'] })
    },
  })
  const doWrite = (run: () => Promise<OpeningOrder>, done: string, after?: () => void) =>
    write.mutate(run, {
      onSuccess: () => {
        notify.success(t(done))
        after?.()
      },
    })

  if (one.isError) return <ErrorBanner className="p-2.5" title={t('opening.list.failedTitle')} message={refusal(one.error)} />
  if (!one.data) return <p className="text-sm text-muted-foreground">{t('opening.detail.loading')}</p>
  const o = one.data
  const can = orderActions(o, { canEnter: canEnterOpening(permissions) })
  const grants = { canEnter: canEnterOpening(permissions), canApprove: canApproveOpening(permissions) }
  const groups = byCategory(o.lines)
  const picked = chosenReleasable(o, chosen)
  const busy = write.isPending
  const toggle = (id: string, on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border p-3" data-dp-open-order={o.openingOrderId}>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold">{t('opening.detail.heading', { store: fsi(o.store) })}</h3>
        <StatusBadge sev={orderSeverity(o.state)}>{t(`opening.state.${o.state}`, { defaultValue: o.state })}</StatusBadge>
        <span className="text-xs text-muted-foreground">
          {t('opening.detail.meta', { warehouse: fsi(o.warehouse), cluster: fsi(o.cluster) })}
        </span>
        {can.finish && (
          <div className="ms-auto flex flex-wrap items-center gap-2">
            {finishing ? (
              <span className="flex flex-wrap items-center gap-2" data-dp-open-finish-ask="">
                <span className="text-sm">{t('opening.finish.ask', { store: fsi(o.store) })}</span>
                <Button
                  onClick={() => doWrite(() => openingApi.finish(o.openingOrderId), 'opening.finish.done', () => setFinishing(false))}
                  disabled={busy}
                  data-dp-open-finish-yes=""
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                  {t('opening.finish.yes')}
                </Button>
                <Button variant="ghost" onClick={() => setFinishing(false)} disabled={busy}>
                  {t('opening.finish.no')}
                </Button>
              </span>
            ) : (
              <Button variant="secondary" onClick={() => setFinishing(true)} disabled={busy} data-dp-open-finish="">
                <Flag className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
                {t('opening.finish.button')}
              </Button>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {t('opening.detail.basis', { cover: fsi(String(o.coverDays)), stores: fsi(String(o.tradingStores)), days: fsi(String(o.averageDays)) })}
        {' · '}
        {t('opening.detail.by', { author: fsi(o.author), at: fsi(stamp(o.addedTime)) })}
      </p>
      <p className="text-sm" data-dp-open-summary="">
        {t('opening.detail.summary', { lines: fsi(String(o.lineCount)), units: fsi(String(o.units)), released: fsi(String(o.releasedLines)) })}
      </p>
      {o.state === 'Finished' && (
        <p className="rounded-md border border-border bg-muted/40 p-2.5 text-sm" data-dp-open-finished="">
          {t('opening.finish.finished', { by: fsi(o.finishedBy), at: fsi(stamp(o.finishedTime)) })}
        </p>
      )}
      {write.isError && (
        <div data-dp-open-refusal={refusalKey(write.error)?.replace('opening.refusal.', '') ?? ''}>
          <ErrorBanner className="p-2.5" title={t('opening.detail.refusedTitle')} message={refusal(write.error)} />
        </div>
      )}

      <Parts
        order={o}
        user={user}
        grants={grants}
        busy={busy}
        onApprove={(p) => doWrite(() => openingApi.approvePart(o.openingOrderId, p.extraOrderId), 'opening.parts.approved')}
        onCancel={(p) => doWrite(() => openingApi.cancelPart(o.openingOrderId, p.extraOrderId), 'opening.parts.cancelled')}
      />

      {can.release && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-md border border-border bg-background p-2" data-dp-open-chosen-bar="">
          <span className="text-sm" data-dp-open-chosen={picked.length}>
            {picked.length === 0 ? t('opening.release.none') : t('opening.release.chosen', { n: fsi(String(picked.length)) })}
          </span>
          {picked.length > 0 && (
            <Button variant="ghost" onClick={() => setChosen(new Set())} disabled={busy}>
              {t('opening.release.clear')}
            </Button>
          )}
          <Button
            className="ms-auto"
            onClick={() => doWrite(() => openingApi.releasePart(o.openingOrderId, { lineIds: picked }), 'opening.release.released', () => setChosen(new Set()))}
            disabled={busy || picked.length === 0}
            data-dp-open-release-chosen=""
          >
            <PackageCheck className="h-3.5 w-3.5" aria-hidden />
            {t('opening.release.releaseChosen')}
          </Button>
        </div>
      )}

      {o.lines.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('opening.detail.noLines')}</p>
      ) : (
        groups.map((g) => {
          const free = g.lines.filter((l) => releasable(o, l)).length
          return (
            <div key={g.category} className="flex flex-col gap-1.5" data-dp-open-category={g.category}>
              <div className="flex flex-wrap items-center gap-3">
                <h4 className="text-sm font-semibold">{g.category ? <Ltr>{g.category}</Ltr> : t('opening.category.none')}</h4>
                <span className="text-xs text-muted-foreground">
                  {t('opening.category.summary', { lines: fsi(String(g.lines.length)), units: fsi(String(g.units)), released: fsi(String(g.released)) })}
                </span>
                {can.release && (
                  <Button
                    variant="secondary"
                    className="ms-auto"
                    onClick={() => doWrite(() => openingApi.releasePart(o.openingOrderId, { category: g.category }), 'opening.release.released')}
                    disabled={busy || free === 0}
                    title={free === 0 ? t('opening.category.nothingFree') : undefined}
                    data-dp-open-release-category={g.category}
                  >
                    <PackageCheck className="h-3.5 w-3.5" aria-hidden />
                    {t('opening.category.release', { n: fsi(String(free)) })}
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      {can.release && <th className={TH}>{t('opening.col.choose')}</th>}
                      <th className={TH}>{t('opening.col.line')}</th>
                      <th className={TH}>{t('opening.col.item')}</th>
                      <th className={TH}>{t('opening.col.description')}</th>
                      <th className={TH}>{t('opening.col.grade')}</th>
                      <th className={TH}>{t('opening.col.averageSale')}</th>
                      <th className={TH}>{t('opening.col.pack')}</th>
                      <th className={TH}>{t('opening.col.proposed')}</th>
                      <th className={TH}>{t('opening.col.qty')}</th>
                      <th className={TH}>{t('opening.col.days')}</th>
                      <th className={TH}>{t('opening.col.where')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.lines.map((l) => (
                      <LineRow
                        key={l.openingLineId}
                        order={o}
                        line={l}
                        canEdit={can.edit}
                        canRelease={can.release}
                        chosen={chosen.has(l.openingLineId)}
                        onChoose={(on) => toggle(l.openingLineId, on)}
                        busy={busy}
                        onSave={(qty, removed, done) =>
                          doWrite(() => openingApi.updateLine(o.openingOrderId, l.openingLineId, { qty, removed }), 'opening.line.saved', done)
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })
      )}
    </section>
  )
}

/** One line: chosen for a part (never once released), its quantity changed in whole packs, removed or kept, and where it is. */
function LineRow({
  order,
  line,
  canEdit,
  canRelease,
  chosen,
  onChoose,
  busy,
  onSave,
}: {
  order: OpeningOrder
  line: OpeningLine
  canEdit: boolean
  canRelease: boolean
  chosen: boolean
  onChoose: (on: boolean) => void
  busy: boolean
  onSave: (qty: number, removed: boolean, done: () => void) => void
}) {
  const { t } = useTranslation(NS)
  const [text, setText] = useState<string | null>(null)
  const status = lineStatus(line, order.parts)
  const skipReason = skipReasonKey(line)
  const editable = canEdit && !line.isReleased
  const typed = text ?? qtyText(line.qty)
  const block = text === null ? null : qtyBlock(text, line.packSize)
  const dirty = text !== null && text.trim() !== qtyText(line.qty)
  const days = daysCovered({ qty: block === null && text !== null ? Number(text) : line.qty, averageSale: line.averageSale })
  const can = releasable(order, line)

  return (
    <tr className={`border-t border-border ${line.removed ? 'text-muted-foreground line-through decoration-muted-foreground/60' : ''}`} data-dp-open-line={line.openingLineId}>
      {canRelease && (
        <td className={TD}>
          <input
            type="checkbox"
            checked={can && chosen}
            disabled={!can || busy}
            onChange={(e) => onChoose(e.target.checked)}
            aria-label={t('opening.col.choose')}
            title={can ? undefined : t('opening.release.notFree')}
            data-dp-open-choose={line.openingLineId}
          />
        </td>
      )}
      <td className={TD}>
        <Ltr>{line.lineNumber}</Ltr>
      </td>
      <td className={TD}>
        <Ltr>{line.item}</Ltr>
      </td>
      <td className={`${TD} max-w-[16rem] truncate`} title={line.description}>
        <bdi>{line.description}</bdi>
      </td>
      <td className={TD}>
        <Ltr>{line.grade}</Ltr>
      </td>
      <td className={TD}>
        <Ltr>{line.averageSale.toFixed(2)}</Ltr>
      </td>
      <td className={TD}>
        <Ltr>{line.packSize}</Ltr>
      </td>
      <td className={TD}>
        <Ltr>{line.proposedQty}</Ltr>
      </td>
      <td className={TD}>
        {editable && !line.removed ? (
          <div className="flex items-center gap-1.5">
            <Input
              value={typed}
              inputMode="numeric"
              dir="ltr"
              onChange={(e) => setText(e.target.value)}
              className="w-20"
              aria-label={t('opening.col.qty')}
              aria-invalid={block !== null}
              data-dp-open-qty={line.openingLineId}
            />
            {dirty && (
              <Button
                variant="secondary"
                onClick={() => onSave(Number(typed), false, () => setText(null))}
                disabled={busy || block !== null}
                title={t('opening.line.save')}
                data-dp-open-save={line.openingLineId}
              >
                <Save className="h-3.5 w-3.5" aria-hidden />
                {t('opening.line.save')}
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={() => onSave(line.qty, true, () => setText(null))}
              disabled={busy}
              title={t('opening.line.remove')}
              aria-label={t('opening.line.remove')}
              data-dp-open-remove={line.openingLineId}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </div>
        ) : editable && line.removed ? (
          <div className="flex items-center gap-1.5">
            <Ltr>{line.qty}</Ltr>
            <Button variant="ghost" onClick={() => onSave(line.qty, false, () => setText(null))} disabled={busy} data-dp-open-restore={line.openingLineId}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              {t('opening.line.restore')}
            </Button>
          </div>
        ) : (
          <Ltr>{line.qty}</Ltr>
        )}
        {block !== null && (
          <p className="mt-0.5 text-xs text-danger-800 no-underline" data-dp-open-qty-block={block}>
            {t(`opening.qtyBlock.${block}`, { pack: fsi(String(line.packSize)) })}
          </p>
        )}
      </td>
      <td className={TD}>{days === null ? t('opening.days.noSale') : <Ltr>{days}</Ltr>}</td>
      <td className={`${TD} max-w-[18rem] truncate`} data-dp-open-where={status.kind}>
        {status.kind === 'drawn' ? (
          <>
            <Link to={`/demand-planning/runs/${encodeURIComponent(line.drawnRunId)}/release`} className="text-primary hover:underline">
              {t('opening.where.drawn', { run: fsi(line.drawnRunId), part: fsi(String(partNumber(order.parts, status.partId) ?? '')) })}
            </Link>
            {/* Why the release skipped or reduced it (the item is on the store's dead-stock list…), in the release's words. */}
            {skipReason && (
              <span className="block truncate text-xs text-muted-foreground" title={t(`${RUNS}:${skipReason}`)} data-dp-open-reason={line.reason}>
                {t(`${RUNS}:${skipReason}`)}
              </span>
            )}
          </>
        ) : (
          t(`opening.where.${status.kind}`, {
            part: fsi(String(partNumber(order.parts, status.partId) ?? '')),
            state: status.partState ? t(`state.${status.partState}`, { defaultValue: status.partState }) : '',
          })
        )}
      </td>
    </tr>
  )
}

/** The parts released: each a draft until another planner approves it, then drawn into the store's next release. */
function Parts({
  order,
  user,
  grants,
  busy,
  onApprove,
  onCancel,
}: {
  order: OpeningOrder
  user: string
  grants: { canEnter: boolean; canApprove: boolean }
  busy: boolean
  onApprove: (p: ExtraOrder) => void
  onCancel: (p: ExtraOrder) => void
}) {
  const { t } = useTranslation(NS)
  const [asking, setAsking] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-1.5" data-dp-open-parts="">
      <h4 className="text-sm font-semibold">{t('opening.parts.heading')}</h4>
      {order.parts.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('opening.parts.none')}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className={TH}>{t('opening.parts.col.part')}</th>
                <th className={TH}>{t('opening.parts.col.added')}</th>
                <th className={TH}>{t('opening.parts.col.author')}</th>
                <th className={TH}>{t('opening.parts.col.state')}</th>
                <th className={TH}>{t('opening.parts.col.lines')}</th>
                <th className={TH}>{t('opening.parts.col.units')}</th>
                <th className={TH}>{t('opening.parts.col.drawn')}</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody>
              {order.parts.map((p, i) => {
                const can = partActions(p, user, grants)
                const own = p.state === 'Draft' && p.author.trim().toLowerCase() === user.trim().toLowerCase()
                return (
                  <tr key={p.extraOrderId} className="border-t border-border" data-dp-open-part={p.extraOrderId}>
                    <td className={TD} title={p.extraOrderId}>
                      {t('opening.parts.number', { n: fsi(String(i + 1)) })}
                    </td>
                    <td className={TD}>
                      <Ltr>{stamp(p.addedTime)}</Ltr>
                    </td>
                    <td className={TD}>{p.author}</td>
                    <td className={TD}>
                      <StatusBadge sev={partSeverity(p.state)}>{t(`state.${p.state}`, { defaultValue: p.state })}</StatusBadge>
                    </td>
                    <td className={TD}>
                      <Ltr>{p.lineCount}</Ltr>
                    </td>
                    <td className={TD}>
                      <Ltr>{p.units}</Ltr>
                    </td>
                    <td className={TD}>
                      <Ltr>{p.drawnLines}</Ltr>
                    </td>
                    <td className={`${TD} text-end`}>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {own && (
                          <span className="text-xs text-muted-foreground" data-dp-open-own={p.extraOrderId}>
                            {t('opening.parts.own')}
                          </span>
                        )}
                        {can.approve && (
                          <Button onClick={() => onApprove(p)} disabled={busy} data-dp-open-approve={p.extraOrderId}>
                            <Check className="h-3.5 w-3.5" aria-hidden />
                            {t('opening.parts.approve')}
                          </Button>
                        )}
                        {can.cancel &&
                          (asking === p.extraOrderId ? (
                            <>
                              <span className="text-xs">{t('opening.parts.cancelAsk')}</span>
                              <Button
                                variant="danger"
                                onClick={() => {
                                  setAsking(null)
                                  onCancel(p)
                                }}
                                disabled={busy}
                                data-dp-open-cancel-yes={p.extraOrderId}
                              >
                                {t('opening.parts.yes')}
                              </Button>
                              <Button variant="ghost" onClick={() => setAsking(null)} disabled={busy}>
                                {t('opening.parts.no')}
                              </Button>
                            </>
                          ) : (
                            <Button variant="danger-outlined" onClick={() => setAsking(p.extraOrderId)} disabled={busy} data-dp-open-cancel={p.extraOrderId}>
                              <X className="h-3.5 w-3.5" aria-hidden />
                              {t('opening.parts.cancel')}
                            </Button>
                          ))}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { Check, Loader2, RefreshCw, Trash2, X } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import type { UrgentPlannerPage, UrgentPlannerRow, UrgentRequest, UrgentStoreUser } from '@/core/models/demand-planning-urgent'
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
import ScreenGate from '@/core/ui/ScreenGate'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { formatPair, fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { URGENT_KEY, urgentApi } from './urgent-api'
import { canAnswerUrgent, canOpenUrgentPlanner, urgentTabs, type UrgentTab } from './urgent-access'
import {
  answerBlock,
  answeredElsewhere,
  answerOf,
  answerSeverity,
  canApprove,
  lastOrderStep,
  localDay,
  NOTE_MAX,
  refuseBlock,
  splitDay,
  stamp,
  withAnswer,
  customerRequestOf,
} from './urgent'

const NS = 'demand-planning-other-orders'

/** The list is read again this often while open, so a request answered by another planner shows as answered. */
const REREAD_MS = 30_000

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/**
 * Demand planning — urgent requests, the planner's list (oms 1038, BackOffice spec 4716 / 4743): the requests of a day
 * (raised that day, or still open from before), each with the store's stock, its last order of the item and how far it
 * got, what is on its way, and the warehouse's stock; the planner approves (perhaps reduced) or refuses with a reason. A tab
 * holds the answered ones, and, for the admin, the store users (which stores each store user raises for).
 *
 * Behind `DemandPlanningUrgent:03` or `:06`; answer with `:02`, never a request one raised; store users with `:06` (an admin
 * without `:03` sees the Store users tab alone). The list is read
 * again every 30 seconds and after a refused answer, so a request answered by another planner reads as answered.
 */
export default function UrgentRequestsPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canOpenUrgentPlanner} ns={NS} keyPrefix="urgentAccess" title={t('urgent.title')} subtitle={t('urgent.subtitle')}>
      <UrgentRequests />
    </ScreenGate>
  )
}

function UrgentRequests() {
  const { t, i18n } = useTranslation(NS)
  const permissions = usePermissions()
  const tabs = urgentTabs(permissions)
  const canAdmin = tabs.includes('storeUsers')
  const lists = tabs.includes('toAnswer')
  const [day, setDay] = useState(() => localDay(new Date()))
  const [warehouse, setWarehouse] = useState('')
  const [tab, setTab] = useState<UrgentTab>(() => tabs[0] ?? 'toAnswer')
  const [picked, setPicked] = useState<string | null>(null)
  const query = { day, state: '', warehouse: warehouse.trim().toUpperCase() }
  const key = [...URGENT_KEY, 'day', query]
  const list = useQuery({
    queryKey: key,
    queryFn: () => urgentApi.day(query),
    retry: false,
    refetchInterval: REREAD_MS,
    refetchOnWindowFocus: true,
    enabled: lists,
  })
  const off = list.error instanceof ApiError && list.error.statusCode === 404
  const rows = list.data?.rows ?? []
  const { toAnswer, answered } = splitDay(rows)
  const shown = tab === 'answered' ? answered : toAnswer
  const pickedRow = rows.find((r) => r.request.urgentRequestId === picked) ?? null

  const columns = useMemo<ColDef<UrgentPlannerRow>[]>(() => {
    const last = (r: UrgentPlannerRow) => {
      const step = lastOrderStep(r.lastOrder)
      // A grid value: no fsi() (it reaches Ctrl+C); the reason a line was not sent or a guard skipped it follows the step.
      const said = t(`urgent.last.${step.kind}`, { qty: step.qty, on: step.on })
      return step.reason ? `${said} · ${t(`demand-planning-runs:reason.${step.reason}`, { defaultValue: step.reason })}` : said
    }
    // A number (null when SAP could not be read), never text: the numeric columns sort 9, 10, 100.
    const stock = (v: number | null | undefined): number | null => (v === null || v === undefined ? null : v)
    return [
      {
        colId: 'raised',
        headerName: t('urgent.col.raised'),
        width: 128,
        valueGetter: (p) => (p.data ? stamp(p.data.request.raisedTime) : ''),
      },
      {
        colId: 'store',
        headerName: t('urgent.col.store'),
        width: 90,
        valueGetter: (p) => p.data?.request.store ?? '',
        tooltipValueGetter: (p) => p.data?.request.storeName ?? '',
      },
      {
        colId: 'item',
        headerName: t('urgent.col.item'),
        width: 95,
        valueGetter: (p) => p.data?.request.item ?? '',
      },
      {
        colId: 'description',
        headerName: t('urgent.col.description'),
        width: 180,
        valueGetter: (p) => p.data?.request.description ?? '',
        tooltipValueGetter: (p) => p.data?.request.description ?? '',
      },
      {
        colId: 'reason',
        headerName: t('urgent.col.reason'),
        width: 140,
        valueGetter: (p) =>
          p.data
            ? localizedName(
                {
                  nameEn: p.data.request.reasonNameEn,
                  nameAr: p.data.request.reasonNameAr,
                },
                i18n.language,
              ) || p.data.request.reasonCode
            : '',
        // oms 1048 (BackOffice 4783, O5): a customer's special request is marked beside its reason, in words.
        cellRenderer: (p: { value?: string; data?: UrgentPlannerRow }) => (
          <span className="inline-flex items-center gap-1.5">
            <span>{p.value}</span>
            {p.data && customerRequestOf(p.data.request, 'en') && (
              <span data-dp-urgent-customer="">
                <StatusBadge sev="go">{t('urgent.customerRequest')}</StatusBadge>
              </span>
            )}
          </span>
        ),
      },
      {
        colId: 'qty',
        headerName: t('urgent.col.qty'),
        width: 75,
        type: 'numericColumn',
        valueGetter: (p) => p.data?.request.qty ?? 0,
      },
      // To answer: the stocks and how far the last order got, to answer by. Answered: the answer, who gave it, the day.
      ...(tab !== 'answered'
        ? ([
            {
              colId: 'storeStock',
              headerName: t('urgent.col.storeStock'),
              width: 95,
              type: 'numericColumn',
              valueGetter: (p) => stock(p.data?.storeStock),
            },
            {
              colId: 'onTheWay',
              headerName: t('urgent.col.onTheWay'),
              width: 95,
              type: 'numericColumn',
              valueGetter: (p) => stock(p.data?.onTheWay),
            },
            {
              // The supplying warehouse and its stock, one machine pair (the grid base isolates the cell).
              colId: 'warehouseStock',
              headerName: t('urgent.col.warehouseStock'),
              width: 130,
              valueGetter: (p) => {
                const r = p.data
                if (!r) return ''
                const qty = stock(r.warehouseStock)
                return formatPair(r.request.warehouse, qty)
              },
            },
            {
              colId: 'lastOrder',
              headerName: t('urgent.col.lastOrder'),
              flex: 1,
              minWidth: 220,
              valueGetter: (p) => (p.data ? last(p.data) : ''),
              tooltipValueGetter: (p) => (p.data ? last(p.data) : ''),
            },
          ] as ColDef<UrgentPlannerRow>[])
        : []),
      ...(tab === 'answered'
        ? [
            {
              colId: 'answer',
              headerName: t('urgent.col.answer'),
              width: 190,
              cellRenderer: (p: { data?: UrgentPlannerRow }) => {
                if (!p.data) return null
                const a = answerOf(p.data.request)
                return (
                  <span data-dp-urgent-row-answer={a.kind}>
                    <StatusBadge sev={answerSeverity(a.kind)}>{t(`urgentAnswer.${a.kind}`, { qty: a.qty })}</StatusBadge>
                  </span>
                )
              },
            } as ColDef<UrgentPlannerRow>,
            {
              colId: 'answeredBy',
              headerName: t('urgent.col.answeredBy'),
              width: 120,
              valueGetter: (p) => p.data?.request.answeredBy ?? '',
            } as ColDef<UrgentPlannerRow>,
            {
              colId: 'expected',
              headerName: t('urgent.col.expected'),
              width: 120,
              valueGetter: (p) => (p.data ? answerOf(p.data.request).expectedOn : ''),
            } as ColDef<UrgentPlannerRow>,
          ]
        : []),
    ]
  }, [t, i18n.language, tab])

  return (
    <div className="flex flex-col gap-3" data-dp-urgent="">
      {lists && (
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t('urgent.day')}>
            <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} className="w-fit" data-dp-urgent-day="" />
          </Field>
          <Field label={t('urgent.warehouse')}>
            <Input
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
              placeholder={t('urgent.allWarehouses')}
              className="w-28"
              data-dp-urgent-warehouse=""
            />
          </Field>
          <Button variant="ghost" onClick={() => void list.refetch()} disabled={list.isFetching} data-dp-urgent-refresh="">
            <RefreshCw className={`h-3.5 w-3.5 ${list.isFetching ? 'animate-spin' : ''}`} aria-hidden />
            {t('urgent.refresh')}
          </Button>
        </div>
      )}

      {off ? (
        <p className="rounded-md border border-border p-2.5 text-sm" data-dp-urgent-off="">
          {t('urgent.off')}
        </p>
      ) : (
        <>
          <div className="inline-flex gap-1" role="tablist" aria-label={t('urgent.tabs.aria')}>
            {lists && (
              <>
                <Chip variant="tab" on={tab === 'toAnswer'} onClick={() => setTab('toAnswer')} data-dp-urgent-tab="toAnswer">
                  {t('urgent.tabs.toAnswer', { n: fsi(String(toAnswer.length)) })}
                </Chip>
                <Chip variant="tab" on={tab === 'answered'} onClick={() => setTab('answered')} data-dp-urgent-tab="answered">
                  {t('urgent.tabs.answered', { n: fsi(String(answered.length)) })}
                </Chip>
              </>
            )}
            {canAdmin && (
              <Chip variant="tab" on={tab === 'storeUsers'} onClick={() => setTab('storeUsers')} data-dp-urgent-tab="storeUsers">
                {t('urgent.tabs.storeUsers')}
              </Chip>
            )}
          </div>
          {tab === 'storeUsers' ? (
            <StoreUsers />
          ) : (
            <>
              {list.isError && <ErrorBanner className="p-2.5" title={t('urgent.failedTitle')} message={apiErrorMessage(list.error, t('urgent.failed'))} />}
              {list.data?.sapMessage && (
                <p className="rounded-md border border-border p-2.5 text-sm" data-dp-urgent-sap-down="">
                  {t('urgent.sapDown')} <bdi className="text-muted-foreground">{list.data.sapMessage}</bdi>
                </p>
              )}
              {list.data && shown.length === 0 ? (
                <p className="text-sm text-muted-foreground" data-dp-urgent-empty={tab}>
                  {t(tab === 'answered' ? 'urgent.answeredEmpty' : 'urgent.toAnswerEmpty')}
                </p>
              ) : (
                <div className="h-[18rem] w-full" data-dp-urgent-rows={tab}>
                  <AgGridReact<UrgentPlannerRow>
                    theme={omsGridTheme}
                    rowData={shown}
                    columnDefs={columns}
                    defaultColDef={DEFAULT_COL_DEF as ColDef<UrgentPlannerRow>}
                    rowHeight={OMS_GRID_ROW_HEIGHT}
                    headerHeight={OMS_GRID_HEADER_HEIGHT}
                    tooltipShowDelay={500}
                    animateRows={false}
                    getRowId={(p) => p.data.request.urgentRequestId}
                    onRowClicked={(e) => e.data && setPicked(e.data.request.urgentRequestId)}
                  />
                </div>
              )}
              {pickedRow ? (
                <Answer key={pickedRow.request.urgentRequestId} row={pickedRow} listKey={key} onClose={() => setPicked(null)} />
              ) : (
                shown.length > 0 && <p className="text-sm text-muted-foreground">{t('urgent.pick')}</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

/**
 * One request and its answer. Open: approve (all, or reduced; naming the warehouse when none was found) or refuse with a
 * reason — never by who raised it. Answered (here, or meanwhile by another planner): the answer, who gave it, the day.
 */
function Answer({ row, listKey, onClose }: { row: UrgentPlannerRow; listKey: readonly unknown[]; onClose: () => void }) {
  const { t, i18n } = useTranslation(NS)
  const permissions = usePermissions()
  const user = useSession((s) => s.userId) ?? ''
  const queryClient = useQueryClient()
  const r = row.request
  // oms 1048 (O5): raised for a customer's special request — marked, and its page one click away.
  const customer = customerRequestOf(r, i18n.language === 'ar' ? 'ar' : 'en')
  // Seen open when picked, answered now, and not by this page: another planner answered it while the page was open.
  const seenOpen = useRef(r.state === 'Open')
  const answeredHere = useRef(false)
  const [refusing, setRefusing] = useState(false)
  const [qty, setQty] = useState('')
  const [warehouse, setWarehouse] = useState('')
  const [reason, setReason] = useState('')
  const busy = useRef(false)

  const done = (key: string) => (answer: UrgentRequest) => {
    answeredHere.current = true
    queryClient.setQueryData<UrgentPlannerPage>(listKey, (page) => (page ? { ...page, rows: withAnswer(page.rows, answer) } : page))
    void queryClient.invalidateQueries({ queryKey: [...URGENT_KEY, 'day'] })
    notify.success(t(key))
  }
  const fail = (err: unknown) => {
    if (!answeredElsewhere(err)) return
    notify.info(t('urgent.answer.elsewhere'))
    void queryClient.invalidateQueries({ queryKey: [...URGENT_KEY, 'day'] })
  }
  const settle = () => {
    busy.current = false
  }
  const approved = useMutation({
    mutationFn: () => {
      const q = qty.trim()
      return urgentApi.approve(r.urgentRequestId, {
        ...(q ? { qty: Number(q) } : {}),
        ...(warehouse.trim() ? { warehouse: warehouse.trim().toUpperCase() } : {}),
      })
    },
    onSuccess: done('urgent.answer.approved'),
    onError: fail,
    onSettled: settle,
  })
  const refused = useMutation({
    mutationFn: () => urgentApi.refuse(r.urgentRequestId, reason.trim()),
    onSuccess: done('urgent.answer.refused'),
    onError: fail,
    onSettled: settle,
  })
  const once = (m: { mutate: () => void }) => () => {
    if (busy.current) return
    busy.current = true
    m.mutate()
  }

  const a = answerOf(r)
  const can = canApprove(r, user, canAnswerUrgent(permissions))
  const own = r.state === 'Open' && r.raisedBy.trim().toLowerCase() === user.trim().toLowerCase()
  const meanwhile = seenOpen.current && r.state !== 'Open' && !answeredHere.current
  const approveBlock = answerBlock(qty, warehouse, r)
  const refusalBlock = refuseBlock(reason)
  const pending = approved.isPending || refused.isPending
  const error = approved.error ?? refused.error
  const q = qty.trim()

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3" data-dp-urgent-picked={r.urgentRequestId} data-dp-urgent-state={r.state}>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold">{t('urgent.answer.heading', { id: fsi(formatPair(r.store, r.item)) })}</h3>
        <span data-dp-urgent-answer={a.kind}>
          <StatusBadge sev={answerSeverity(a.kind)}>{t(`urgentAnswer.${a.kind}`, { qty: fsi(String(a.qty)) })}</StatusBadge>
        </span>
        {a.expectedOn && <span className="text-xs">{t('urgentAnswer.expected', { date: fsi(a.expectedOn) })}</span>}
        {customer && (
          <span className="inline-flex items-center gap-1.5" data-dp-urgent-customer="">
            <StatusBadge sev="go">{t('urgent.customerRequest')}</StatusBadge>
            {customer.href && (
              <Link to={customer.href} className="text-xs text-primary underline-offset-2 hover:underline" data-dp-urgent-customer-open="">
                {t('urgent.openCustomerRequest', { id: fsi(customer.requestId) })}
              </Link>
            )}
          </span>
        )}
        <Button variant="ghost" className="ms-auto" onClick={onClose} disabled={pending}>
          <X className="h-3.5 w-3.5" aria-hidden />
          {t('urgent.answer.back')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        <bdi>{r.description}</bdi> ·{' '}
        {t('urgent.answer.raisedBy', {
          by: fsi(r.raisedBy),
          at: fsi(stamp(r.raisedTime)),
        })}
        {r.answeredBy && (
          <>
            {' '}
            ·{' '}
            {t('urgent.answer.answeredBy', {
              by: fsi(r.answeredBy),
              at: fsi(stamp(r.answeredTime)),
            })}
          </>
        )}
      </p>
      {r.note && (
        <p className="text-sm">
          <span className="text-muted-foreground">{t('urgent.answer.note')}: </span>
          <bdi className="whitespace-pre-wrap">{r.note}</bdi>
        </p>
      )}
      {a.kind === 'refused' && (
        <p className="whitespace-pre-wrap text-sm" dir="auto" data-dp-urgent-refusal="">
          {a.reason}
        </p>
      )}
      {meanwhile && (
        <p className="rounded-md border border-border bg-muted p-2.5 text-sm" data-dp-urgent-meanwhile="">
          {t('urgent.answer.answeredMeanwhile')}
        </p>
      )}
      {own && (
        <p className="text-xs text-muted-foreground" data-dp-urgent-own="">
          {t('urgent.answer.own')}
        </p>
      )}
      {error !== null && !answeredElsewhere(error) && (
        <ErrorBanner className="p-2.5" title={t('urgent.answer.refusedTitle')} message={apiErrorMessage(error, t('urgent.failed'))} />
      )}
      {can &&
        (refusing ? (
          <div className="flex flex-col gap-2" data-dp-urgent-refusing="">
            <Field label={t('urgent.answer.refuseReason')} hint={t('urgent.answer.refuseReasonHint')}>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={NOTE_MAX}
                className="w-full"
                data-dp-urgent-refuse-reason=""
              />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={() => setRefusing(false)} disabled={pending}>
                {t('urgent.answer.back')}
              </Button>
              {refusalBlock && (
                <span className="text-xs text-muted-foreground" data-dp-urgent-refuse-block={refusalBlock}>
                  {t(`urgent.answer.block.${refusalBlock}`)}
                </span>
              )}
              <Button variant="danger" className="ms-auto" onClick={once(refused)} disabled={refusalBlock !== null || pending} data-dp-urgent-refuse-send="">
                {refused.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                {t('urgent.answer.sendRefusal')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-3" data-dp-urgent-approving="">
            <Field label={t('urgent.answer.qty')} hint={t('urgent.answer.qtyHint', { qty: fsi(String(r.qty)) })}>
              <Input value={qty} inputMode="numeric" maxLength={7} onChange={(e) => setQty(e.target.value)} dir="ltr" className="w-24" data-dp-urgent-give="" />
            </Field>
            {r.warehouse.trim() === '' && (
              <Field label={t('urgent.answer.warehouse')} hint={t('urgent.answer.warehouseHint')}>
                <Input value={warehouse} maxLength={10} onChange={(e) => setWarehouse(e.target.value)} dir="ltr" className="w-28" data-dp-urgent-give-wh="" />
              </Field>
            )}
            <div className="ms-auto flex flex-wrap items-center gap-2 self-center">
              {approveBlock && (
                <span className="text-xs text-muted-foreground" data-dp-urgent-approve-block={approveBlock}>
                  {t(`urgent.answer.block.${approveBlock}`)}
                </span>
              )}
              <Button variant="danger-outlined" onClick={() => setRefusing(true)} disabled={pending} data-dp-urgent-refuse="">
                <X className="h-3.5 w-3.5" aria-hidden />
                {t('urgent.answer.refuse')}
              </Button>
              <Button onClick={once(approved)} disabled={approveBlock !== null || pending} data-dp-urgent-approve="">
                {approved.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
                {q && approveBlock === null && Number(q) < r.qty ? t('urgent.answer.reduce', { qty: fsi(q) }) : t('urgent.answer.approve')}
              </Button>
            </div>
          </div>
        ))}
    </section>
  )
}

/** The admin's list of who raises for which store (`DpUrgentStoreUser`): add a line, remove one. */
function StoreUsers() {
  const { t } = useTranslation(NS)
  const queryClient = useQueryClient()
  const [userId, setUserId] = useState('')
  const [store, setStore] = useState('')
  const key = [...URGENT_KEY, 'store-users']
  const list = useQuery({
    queryKey: key,
    queryFn: () => urgentApi.storeUsers({ user: '', store: '' }),
    retry: false,
  })
  const reread = () => void queryClient.invalidateQueries({ queryKey: key })
  const added = useMutation({
    mutationFn: () =>
      urgentApi.addStoreUser({
        userId: userId.trim(),
        store: store.trim().toUpperCase(),
      }),
    onSuccess: () => {
      notify.success(t('urgent.users.added'))
      setUserId('')
      setStore('')
      reread()
    },
  })
  const removed = useMutation({
    mutationFn: (line: UrgentStoreUser) => urgentApi.removeStoreUser(line.userId, line.store),
    onSuccess: () => {
      notify.success(t('urgent.users.removed'))
      reread()
    },
  })

  const columns = useMemo<ColDef<UrgentStoreUser>[]>(
    () => [
      { field: 'userId', headerName: t('urgent.users.col.user'), width: 130 },
      {
        field: 'userName',
        headerName: t('urgent.users.col.userName'),
        width: 180,
      },
      { field: 'store', headerName: t('urgent.users.col.store'), width: 90 },
      {
        field: 'storeName',
        headerName: t('urgent.users.col.storeName'),
        flex: 1,
        minWidth: 160,
      },
      {
        field: 'addedBy',
        headerName: t('urgent.users.col.addedBy'),
        width: 120,
      },
      {
        field: 'addedTime',
        headerName: t('urgent.users.col.addedTime'),
        width: 140,
        valueFormatter: (p) => stamp(String(p.value ?? '')),
      },
      {
        colId: 'remove',
        headerName: t('urgent.users.col.remove'),
        width: 110,
        sortable: false,
        cellRenderer: (p: { data?: UrgentStoreUser }) =>
          p.data ? (
            <Button
              variant="ghost"
              onClick={() => p.data && removed.mutate(p.data)}
              disabled={removed.isPending}
              data-dp-urgent-user-remove={`${p.data.userId}|${p.data.store}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              {t('urgent.users.remove')}
            </Button>
          ) : null,
      },
    ],
    [t, removed],
  )

  const error = list.error ?? added.error ?? removed.error
  return (
    <section className="flex flex-col gap-2" data-dp-urgent-users="">
      <p className="text-xs text-muted-foreground">{t('urgent.users.note')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('urgent.users.user')}>
          <Input value={userId} maxLength={50} onChange={(e) => setUserId(e.target.value)} dir="ltr" className="w-40" data-dp-urgent-user-id="" />
        </Field>
        <Field label={t('urgent.users.store')}>
          <Input value={store} maxLength={10} onChange={(e) => setStore(e.target.value)} dir="ltr" className="w-28" data-dp-urgent-user-store="" />
        </Field>
        <Button onClick={() => added.mutate()} disabled={!userId.trim() || !store.trim() || added.isPending} data-dp-urgent-user-add="">
          {t('urgent.users.add')}
        </Button>
      </div>
      {error !== null && <ErrorBanner className="p-2.5" title={t('urgent.users.failedTitle')} message={apiErrorMessage(error, t('urgent.users.failed'))} />}
      {list.data && list.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('urgent.users.empty')}</p>
      ) : (
        <div className="h-[18rem] w-full" data-dp-urgent-users-grid="">
          <AgGridReact<UrgentStoreUser>
            theme={omsGridTheme}
            rowData={list.data ?? []}
            columnDefs={columns}
            defaultColDef={DEFAULT_COL_DEF as ColDef<UrgentStoreUser>}
            rowHeight={OMS_GRID_ROW_HEIGHT}
            headerHeight={OMS_GRID_HEADER_HEIGHT}
            animateRows={false}
            getRowId={(p) => `${p.data.userId}|${p.data.store}`}
          />
        </div>
      )}
    </section>
  )
}

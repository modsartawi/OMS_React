import { useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
// Side-effect import: registers AG Grid Community modules within this chunk.
import '@/core/ag-grid-setup'
import { Loader2, Send } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import type { UrgentReason, UrgentRequest, UrgentStoreWeek } from '@/core/models/demand-planning-urgent'
import { notify } from '@/core/services/notify'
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
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { URGENT_KEY, urgentApi } from './urgent-api'
import { canRaiseUrgent } from './urgent-access'
import { answerOf, answerSeverity, dayOf, NOTE_MAX, raiseBlock, stamp, weekOf } from './urgent'

const NS = 'demand-planning-other-orders'

const DEFAULT_COL_DEF: ColDef = {
  ...OMS_GRID_BASE_COL_DEF,
  sortable: true,
  resizable: true,
  suppressHeaderMenuButton: true,
}

/**
 * Demand planning — a store's urgent request (oms 1038, BackOffice spec 4716 / 4743): a store user asks for an item outside
 * the store's wave (item, quantity, a reason from the fixed list), sees how many requests are left this week, and reads
 * the store's requests with their answer and the day each is expected. The stores are the ones listed for the user
 * (`DpUrgentStoreUser`), never the session's store; at the weekly limit the form is closed and says when it opens again.
 *
 * Behind `DemandPlanningUrgent:01` (the doors check again). A store user holds no other demand planning key, so this is the
 * one demand planning page they see.
 */
export default function UrgentStorePage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canRaiseUrgent} ns={NS} keyPrefix="urgentStoreAccess" title={t('urgentStore.title')} subtitle={t('urgentStore.subtitle')}>
      <UrgentStore />
    </ScreenGate>
  )
}

function UrgentStore() {
  const { t, i18n } = useTranslation(NS)
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState('')
  const page = useQuery({
    queryKey: [...URGENT_KEY, 'store'],
    queryFn: () => urgentApi.storePage(''),
    retry: false,
  })
  const off = page.error instanceof ApiError && page.error.statusCode === 404
  const stores = page.data?.stores ?? []
  // One store: it is the store. Several: the user picks one; the list shows them all until then.
  const store = stores.length === 1 ? stores[0].store : picked
  const week = stores.find((s) => s.store === store) ?? null
  const requests = (page.data?.requests ?? []).filter((r) => !store || r.store === store)

  const columns = useMemo<ColDef<UrgentRequest>[]>(
    () => [
      { field: 'raisedTime', headerName: t('urgentStore.list.col.raised'), width: 140, valueFormatter: (p) => stamp(String(p.value ?? '')) },
      ...(stores.length > 1 ? [{ field: 'store', headerName: t('urgentStore.list.col.store'), width: 90 } as ColDef<UrgentRequest>] : []),
      { field: 'item', headerName: t('urgentStore.list.col.item'), width: 100 },
      { field: 'description', headerName: t('urgentStore.list.col.description'), width: 200, tooltipField: 'description' },
      { field: 'qty', headerName: t('urgentStore.list.col.qty'), width: 90, type: 'numericColumn' },
      {
        colId: 'reason',
        headerName: t('urgentStore.list.col.reason'),
        width: 170,
        valueGetter: (p) => (p.data ? localizedName({ nameEn: p.data.reasonNameEn, nameAr: p.data.reasonNameAr }, i18n.language) || p.data.reasonCode : ''),
      },
      {
        colId: 'answer',
        headerName: t('urgentStore.list.col.answer'),
        width: 210,
        cellRenderer: (p: { data?: UrgentRequest }) => {
          if (!p.data) return null
          const a = answerOf(p.data)
          return (
            <span data-dp-urgent-answer={a.kind}>
              <StatusBadge sev={answerSeverity(a.kind)}>{t(`urgentAnswer.${a.kind}`, { qty: a.qty })}</StatusBadge>
            </span>
          )
        },
      },
      {
        colId: 'expected',
        headerName: t('urgentStore.list.col.expected'),
        width: 130,
        valueGetter: (p) => (p.data ? answerOf(p.data).expectedOn : ''),
      },
      {
        colId: 'why',
        headerName: t('urgentStore.list.col.why'),
        flex: 1,
        minWidth: 200,
        valueGetter: (p) => (p.data ? p.data.refusalReason || p.data.note : ''),
        tooltipValueGetter: (p) => (p.data ? p.data.refusalReason || p.data.note : ''),
      },
    ],
    [t, i18n.language, stores.length],
  )

  if (off)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-dp-urgent-off="">
        {t('urgentStore.off')}
      </p>
    )
  if (page.isError) return <ErrorBanner className="p-2.5" title={t('urgentStore.failedTitle')} message={apiErrorMessage(page.error, t('urgentStore.failed'))} />
  if (!page.data) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
  if (stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-dp-urgent-no-store="">
        {t('urgentStore.noStore')}
      </p>
    )

  return (
    <div className="flex flex-col gap-3" data-dp-urgent-store="">
      {stores.length > 1 && (
        <Field label={t('urgentStore.store')}>
          <Select value={picked} onChange={(e) => setPicked(e.target.value)} className="w-64" data-dp-urgent-store-pick="">
            <option value="">{t('urgentStore.form.block.store')}</option>
            {stores.map((s) => (
              <option key={s.store} value={s.store}>
                {fsi(s.storeName ? `${s.store} · ${s.storeName}` : s.store)}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {week && (
        <RaiseForm
          key={week.store}
          week={week}
          reasons={page.data.reasons}
          onSent={() => void queryClient.invalidateQueries({ queryKey: [...URGENT_KEY, 'store'] })}
        />
      )}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t('urgentStore.list.title')}</h3>
        {requests.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-dp-urgent-mine-empty="">
            {t('urgentStore.list.empty')}
          </p>
        ) : (
          <div className="h-[20rem] w-full" data-dp-urgent-mine="">
            <AgGridReact<UrgentRequest>
              theme={omsGridTheme}
              rowData={requests}
              columnDefs={columns}
              defaultColDef={DEFAULT_COL_DEF as ColDef<UrgentRequest>}
              rowHeight={OMS_GRID_ROW_HEIGHT}
              headerHeight={OMS_GRID_HEADER_HEIGHT}
              tooltipShowDelay={500}
              animateRows={false}
              getRowId={(p) => p.data.urgentRequestId}
            />
          </div>
        )}
      </section>
    </div>
  )
}

/** The store's week and the form: item, quantity, reason, note. Closed at the weekly limit, saying when it opens again. */
function RaiseForm({
  week,
  reasons,
  onSent,
}: {
  week: UrgentStoreWeek
  reasons: UrgentReason[]
  onSent: () => void
}) {
  const { t, i18n } = useTranslation(NS)
  const [item, setItem] = useState('')
  const [qty, setQty] = useState('')
  const [reasonCode, setReasonCode] = useState('')
  const [note, setNote] = useState('')
  // A double click lands both clicks before React re-renders the button disabled: one press sends one request.
  const sending = useRef(false)
  const w = weekOf(week)
  const block = raiseBlock({ item, qty, reasonCode, note }, week)

  const sent = useMutation({
    mutationFn: () => urgentApi.raise({ store: week.store, item: item.trim(), qty: Number(qty.trim()), reasonCode, note: note.trim() }),
    onSettled: () => {
      sending.current = false
    },
    onError: () => onSent(), // a limit or a duplicate met at the door: read the week again
    onSuccess: () => {
      notify.success(t('urgentStore.form.sent'))
      setItem('')
      setQty('')
      setReasonCode('')
      setNote('')
      onSent()
    },
  })

  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3" data-dp-urgent-form={w.open ? 'open' : 'closed'}>
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-sm font-semibold">{t('urgentStore.form.title')}</h3>
        <span className="text-sm" data-dp-urgent-for={week.store}>
          <Ltr>{week.storeName ? `${week.store} · ${week.storeName}` : week.store}</Ltr>
        </span>
        <span data-dp-urgent-week={`${w.left}/${w.limit}`}>
          <StatusBadge sev={w.open ? 'go' : 'warn'}>{t('urgentStore.week', { left: fsi(String(w.left)), limit: fsi(String(w.limit)) })}</StatusBadge>
        </span>
        <span className="text-xs text-muted-foreground">
          {t('urgentStore.weekRange', { from: fsi(dayOf(week.weekFrom)), to: fsi(dayOf(week.weekTo)) })}
        </span>
      </div>
      {!w.open ? (
        <p className="rounded-md border border-border bg-muted p-2.5 text-sm" data-dp-urgent-closed={w.reopensOn}>
          {t('urgentStore.closed', { limit: fsi(String(w.limit)), date: fsi(w.reopensOn) })}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-start gap-3">
            <Field label={t('urgentStore.form.item')} hint={t('urgentStore.form.itemHint')}>
              <Input value={item} maxLength={18} onChange={(e) => setItem(e.target.value)} dir="ltr" className="w-36" data-dp-urgent-item="" />
            </Field>
            <Field label={t('urgentStore.form.qty')}>
              <Input value={qty} inputMode="numeric" maxLength={7} onChange={(e) => setQty(e.target.value)} dir="ltr" className="w-24" data-dp-urgent-qty="" />
            </Field>
            <Field label={t('urgentStore.form.reason')}>
              <Select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)} className="w-64" data-dp-urgent-reason="">
                <option value="">{t('urgentStore.form.pickReason')}</option>
                {reasons.map((r) => (
                  <option key={r.code} value={r.code}>
                    {localizedName(r, i18n.language) || r.code}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t('urgentStore.form.note')} hint={t('urgentStore.form.noteHint')}>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={NOTE_MAX} className="w-full" data-dp-urgent-note="" />
          </Field>
          {sent.isError && <ErrorBanner className="p-2.5" title={t('urgentStore.form.refusedTitle')} message={apiErrorMessage(sent.error, t('urgentStore.failed'))} />}
          <div className="flex flex-wrap items-center gap-2">
            {block !== null && (
              <span className="text-xs text-muted-foreground" data-dp-urgent-block={block}>
                {t(`urgentStore.form.block.${block}`)}
              </span>
            )}
            <Button
              className="ms-auto"
              onClick={() => {
                if (sending.current) return
                sending.current = true
                sent.mutate()
              }}
              disabled={block !== null || sent.isPending}
              data-dp-urgent-send=""
            >
              {sent.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
              {t('urgentStore.form.send')}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}

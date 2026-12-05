import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import { canApproveDeadStockReturns, canViewDeadStock, deadStockAbsent } from '@/core/demand-planning-dead-stock'
import { RETURN_LINE_STATES, RETURN_REFUSAL_REASONS, type DeadReturn, type ReturnLine, type ReturnList, type ReturnRefusalReason } from '@/core/models/demand-planning-dead-stock'
import { usePermissions } from '@/core/permissions'
import { useSession } from '@/core/session'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import GridPager from '@/core/ui/GridPager'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { localizedName } from '@/core/util/localized-name'
import { useDebounced } from '@/core/util/use-debounced'
import { DEAD_STOCK_KEY, deadStockApi, deadStockKeys } from './api'
import { dayOf, money, qty, saleWords, timeOf } from './dead-stock'
import {
  NOTE_MAX,
  RETURNS_PAGE,
  RETURN_TABS,
  afterRefusal,
  approveBlock,
  decidedKey,
  decisionFailure,
  keptTotals,
  lineQuantities,
  mayDecide,
  mayRefuse,
  mayResend,
  mayTakeOff,
  refusalReasons,
  refuseBlock,
  returnStatus,
  returnsTarget,
  sendOn,
  tabOfReturn,
  toneSeverity,
  withReturn,
} from './returns'

const NS = 'demand-planning-dead-stock'
const NO_LINES: ReadonlySet<string> = new Set()

/**
 * Demand planning — dead stock, the returns to the warehouse (oms 1051, BackOffice spec 4802): the returns the night
 * proposes, one per store. An approver opens one to its lines, takes lines off, approves it (the lines taken off go with
 * the approval: nothing is saved before) or refuses it with a reason from the server's list; afterwards the page follows
 * it: waiting for the store, issued, received, or lapsed.
 *
 * Routes: BackOffice 4805 (`Returns`, `Returns/{id}`), 4806 (`Approve`, `Refuse`, `Resend`). Behind
 * `DemandPlanningDeadStock:01`; the decisions with `:02` (never `:03` alone), and only on a return the SERVER says this reader may
 * decide (`canApprove` / `canResend`: their region, never their own store). The returns' routes are absent (a bare 404)
 * while returns are off; the decisions' while the send is off (`sendOn: false` on the list).
 */
export default function ReturnsPage() {
  const { t } = useTranslation(NS)
  return (
    <ScreenGate can={canViewDeadStock} ns={NS} title={t('returns.title')} subtitle={t('returns.subtitle')}>
      <Returns />
    </ScreenGate>
  )
}

function Returns() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const target = returnsTarget(params)
  const canApprove = canApproveDeadStockReturns(usePermissions())
  const user = useSession((s) => s.userId)
  const queryClient = useQueryClient()
  const [refusing, setRefusing] = useState<DeadReturn | null>(null)
  // The lines taken off the opened return. Nothing is saved until Approve sends them; another return starts empty.
  const [off, setOff] = useState<{ returnId: string; lines: ReadonlySet<string> }>({ returnId: '', lines: NO_LINES })
  const offLines = off.returnId === target.return ? off.lines : NO_LINES

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  // The store and region are typed: the read waits for the typing to stop.
  const store = useDebounced(target.store.toUpperCase(), 400)
  const region = useDebounced(target.region, 400)
  const filter = { state: target.tab, region, store, page: target.page }
  const list = useQuery({
    queryKey: deadStockKeys.returns(filter),
    queryFn: () => deadStockApi.returns({ ...filter, pageSize: RETURNS_PAGE }),
    retry: false,
  })
  // The return opened (by a click, or a link from the store's list): read alone, with its lines.
  const opened = useQuery({
    queryKey: deadStockKeys.oneReturn(target.return),
    queryFn: () => deadStockApi.oneReturn(target.return),
    enabled: !!target.return,
    retry: false,
  })
  // A link that names no tab opens on the return's own tab, once it is read.
  const patched = useRef('')
  useEffect(() => {
    if (!opened.data || patched.current === opened.data.returnId) return
    patched.current = opened.data.returnId
    if (!params.has('tab')) set({ tab: tabOfReturn(opened.data) })
    // Only when a return is first read: `set` and `params` change with every keystroke.
  }, [opened.data])

  /** Put the return the server answered in place on the page, then read the lists again. */
  const showReturn = (ret: DeadReturn) => {
    queryClient.setQueryData(deadStockKeys.oneReturn(ret.returnId), ret)
    queryClient.setQueriesData<ReturnList>({ queryKey: [...deadStockKeys.returnsAll(), 'list'] }, (l) => (l ? withReturn(l, ret) : l))
    void queryClient.invalidateQueries({ queryKey: DEAD_STOCK_KEY })
  }

  /**
   * A decision the server refused (`afterRefusal`). `decided`: someone decided the return first; `changed` / `line`: the
   * night rebuilt it since it was read. Each time it is read again and shown as it stands; the decision is never sent
   * again (no retry anywhere on this path).
   */
  const onRefused = async (ret: DeadReturn, err: unknown) => {
    const why = decisionFailure(err)
    const plan = afterRefusal(why)
    if (plan.say === 'server') toast.error(apiErrorMessage(err, t('returns.decide.failed')))
    if (plan.say === 'error') toast.error(t(`returns.decide.${why}`))
    if (plan.say === 'info') toast.info(t(`returns.decide.${why}`))
    if (plan.forgetLines) setOff({ returnId: '', lines: NO_LINES })
    if (plan.then === 'stay') return
    if (plan.then === 'gone') {
      // The night withdrew it: nothing is left to read.
      if (target.return === ret.returnId) set({ return: '' })
      void queryClient.invalidateQueries({ queryKey: DEAD_STOCK_KEY })
      return
    }
    try {
      const now = await deadStockApi.oneReturn(ret.returnId)
      // Decided first by the reader themself (another tab, a stale page) is not "someone else".
      if (why === 'decided') toast.info(t(`returns.decide.${decidedKey(now, user)}`))
      showReturn(now)
    } catch {
      if (why === 'decided') toast.info(t('returns.decide.decided'))
      void queryClient.invalidateQueries({ queryKey: DEAD_STOCK_KEY })
    }
  }

  // One decision at a time, held by a ref: a second click lands before the pending state is drawn.
  const sending = useRef(false)
  const once = (send: () => void) => {
    if (sending.current) return
    sending.current = true
    send()
  }
  const settled = () => {
    sending.current = false
  }

  const approve = useMutation({
    mutationFn: (v: { ret: DeadReturn; removed: string[] }) => deadStockApi.approve(v.ret, v.removed),
    retry: false,
    onSettled: settled,
    onSuccess: (ret) => {
      setOff({ returnId: '', lines: NO_LINES })
      showReturn(ret)
      toast.success(t('returns.decide.approved', { store: fsi(ret.store) }))
    },
    onError: (err, v) => void onRefused(v.ret, err),
  })
  const refuse = useMutation({
    mutationFn: (v: { ret: DeadReturn; reasonCode: string; note: string }) => deadStockApi.refuse(v.ret.returnId, { reasonCode: v.reasonCode, note: v.note }),
    retry: false,
    onSettled: settled,
    onSuccess: (ret) => {
      setRefusing(null)
      setOff({ returnId: '', lines: NO_LINES })
      showReturn(ret)
      toast.success(t('returns.decide.refused', { store: fsi(ret.store) }))
    },
    onError: (err, v) => {
      // A reason or note the server refuses is fixed in the dialog; anything else closes it.
      const why = decisionFailure(err)
      if (why !== 'reason' && why !== 'note') setRefusing(null)
      void onRefused(v.ret, err)
    },
  })
  const resend = useMutation({
    mutationFn: (ret: DeadReturn) => deadStockApi.resend(ret.returnId),
    retry: false,
    onSettled: settled,
    onSuccess: (ret) => {
      showReturn(ret)
      toast.success(t('returns.decide.resent', { store: fsi(ret.store) }))
    },
    onError: (err, ret) => void onRefused(ret, err),
  })
  const busy = approve.isPending || refuse.isPending || resend.isPending

  if (deadStockAbsent(list.error))
    return (
      <p className="text-sm text-muted-foreground" data-dp-returns-off="">
        {t('returns.off')}
      </p>
    )

  const returns = list.data?.returns ?? []
  const reasons = refusalReasons(list.data, opened.data)
  // Approve, Refuse and Send again only where the send is on: their routes are absent otherwise.
  const mayApprove = canApprove && sendOn(list.data)
  // A return opened by a link that the list does not hold (another page, another filter) is drawn first, alone.
  const apart = opened.data && !returns.some((r) => r.returnId === opened.data.returnId) ? opened.data : null
  const toggle = (returnId: string) => set({ return: target.return === returnId ? '' : returnId })
  const takeOff = (returnId: string, lineId: string) => {
    const next = new Set(off.returnId === returnId ? off.lines : NO_LINES)
    if (next.has(lineId)) next.delete(lineId)
    else next.add(lineId)
    setOff({ returnId, lines: next })
  }

  const card = (listed: DeadReturn) => {
    const isOpen = listed.returnId === target.return
    // The opened return's own read is the newer one, and the one with lines.
    const ret = isOpen && opened.data ? opened.data : listed
    return (
      <ReturnCard
        key={ret.returnId}
        ret={ret}
        open={isOpen}
        lines={isOpen ? (opened.data?.lines ?? null) : null}
        linesFailed={isOpen && opened.isError}
        reasons={reasons}
        mayApprove={mayApprove}
        off={isOpen ? offLines : NO_LINES}
        busy={busy}
        onToggle={() => toggle(ret.returnId)}
        onTakeOff={(lineId) => takeOff(ret.returnId, lineId)}
        onApprove={() => once(() => approve.mutate({ ret, removed: [...offLines] }))}
        onRefuse={() => setRefusing(ret)}
        onResend={() => once(() => resend.mutate(ret))}
      />
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-3" data-dp-returns="">
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('returns.region')}>
          <Input value={target.region} onChange={(e) => set({ region: e.target.value, page: '' })} placeholder={t('returns.allRegions')} className="w-36" data-dp-returns-region="" />
        </Field>
        <Field label={t('returns.store')}>
          <Input value={target.store} onChange={(e) => set({ store: e.target.value, page: '' })} placeholder={t('returns.allStores')} className="w-32" data-dp-returns-store="" />
        </Field>
      </div>
      {list.data && !list.data.sendOn && (
        <p className="text-xs" data-dp-returns-send-off="">
          {t('returns.sendOff')}
        </p>
      )}
      {list.data?.restricted && <p className="text-xs text-muted-foreground">{t('returns.restricted')}</p>}

      <div className="flex flex-wrap gap-1" role="tablist" aria-label={t('returns.tabsAria')}>
        {RETURN_TABS.map((key) => (
          <Chip key={key} variant="tab" on={target.tab === key} onClick={() => set({ tab: key, page: '' })} data-dp-returns-tab={key}>
            {t(`returns.tab.${key}`)}
          </Chip>
        ))}
      </div>

      {apart && card(apart)}

      {list.isError ? (
        <ErrorBanner className="p-2.5" title={t('returns.failedTitle')} message={apiErrorMessage(list.error, t('returns.failed'))} />
      ) : !list.data ? (
        <p className="text-sm text-muted-foreground">{t('returns.loading')}</p>
      ) : returns.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-dp-returns-empty="">
          {t(`returns.empty.${target.tab}`)}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground" data-dp-returns-total="">
            <Trans t={t} i18nKey="returns.total" values={{ returns: qty(list.data.total), value: money(list.data.totalValue) }} components={{ n: <Ltr />, v: <Ltr /> }} />
          </p>
          {returns.map(card)}
          {list.data.total > list.data.pageSize && (
            <GridPager page={list.data.page} pageSize={list.data.pageSize} totalMatches={list.data.total} busy={list.isFetching} onPage={(page) => set({ page: page > 1 ? String(page) : '' })} />
          )}
        </>
      )}

      <RefuseDialog
        ret={refusing}
        reasons={reasons}
        busy={refuse.isPending}
        onClose={() => !refuse.isPending && setRefusing(null)}
        onRefuse={(reasonCode, note) => refusing && once(() => refuse.mutate({ ret: refusing, reasonCode, note }))}
      />
    </div>
  )
}

function ReturnCard({
  ret,
  open,
  lines,
  linesFailed,
  reasons,
  mayApprove,
  off,
  busy,
  onToggle,
  onTakeOff,
  onApprove,
  onRefuse,
  onResend,
}: {
  ret: DeadReturn
  open: boolean
  /** The opened return's lines; null while they are read (or the card is closed). */
  lines: ReturnLine[] | null
  linesFailed: boolean
  reasons: readonly ReturnRefusalReason[]
  /** The reader holds an approve grant and the send is on; the return's own `canApprove` / `canResend` decide the rest. */
  mayApprove: boolean
  off: ReadonlySet<string>
  busy: boolean
  onToggle: () => void
  onTakeOff: (lineId: string) => void
  onApprove: () => void
  onRefuse: () => void
  onResend: () => void
}) {
  const { t, i18n } = useTranslation(NS)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [open])
  const status = returnStatus(ret)
  const decide = mayDecide(ret, mayApprove)
  const again = mayResend(ret, mayApprove)
  const kept = lines ? keptTotals(lines, off) : null
  const block = lines ? approveBlock(lines, off) : null
  const reason = reasons.find((r) => r.code === ret.refusalReasonCode)
  const reasonName =
    (reason && localizedName(reason, i18n.language)) ||
    t(`refuseReason.${(RETURN_REFUSAL_REASONS as readonly string[]).includes(ret.refusalReasonCode) ? ret.refusalReasonCode : 'unknown'}`)
  return (
    <section
      ref={ref}
      className={`flex min-w-0 flex-col gap-2.5 rounded-lg border bg-card p-4 ${open ? 'border-primary' : 'border-border/60'}`}
      data-dp-return={ret.returnId}
      data-dp-return-state={status.state}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="break-words text-sm font-semibold">
            <Trans t={t} i18nKey="returns.card.title" values={{ store: ret.store, warehouse: ret.warehouse }} components={{ s: <Ltr />, w: <Ltr /> }} />
          </h3>
          <p className="break-words text-xs text-muted-foreground">
            <bdi>{ret.storeName}</bdi>
            {ret.region && (
              <>
                {' · '}
                <bdi>{ret.region}</bdi>
              </>
            )}
            {' · '}
            <Trans t={t} i18nKey="returns.card.figures" values={{ rows: qty(ret.rows), qty: qty(ret.qty), value: money(ret.value) }} components={{ n: <Ltr />, q: <Ltr />, v: <Ltr /> }} />
            {' · '}
            <Trans t={t} i18nKey="returns.card.proposedOn" values={{ day: dayOf(ret.proposedOn) }} components={{ d: <Ltr /> }} />
          </p>
        </div>
        <StatusBadge sev={toneSeverity(status.tone)}>{t(`state.${status.state}`)}</StatusBadge>
      </div>

      {status.reason && (
        <p className="break-words text-xs" data-dp-return-reason="">
          {t(`returns.card.reason.${status.state}`)} <bdi>{status.reason}</bdi>
        </p>
      )}
      {ret.decidedBy && (
        <p className="break-words text-xs text-muted-foreground" data-dp-return-decided="">
          <Trans
            t={t}
            i18nKey={ret.state === 'refused' ? 'returns.card.refusedBy' : 'returns.card.approvedBy'}
            values={{ who: ret.decidedBy, at: timeOf(ret.decidedAt) }}
            components={{ w: <bdi />, a: <Ltr /> }}
          />
          {ret.sentAt && (
            <>
              {' · '}
              <Trans t={t} i18nKey="returns.card.sent" values={{ at: timeOf(ret.sentAt), draft: String(ret.drsDraftId ?? '') }} components={{ a: <Ltr />, d: <Ltr /> }} />
            </>
          )}
          {ret.sapDocument && (
            <>
              {' · '}
              <Trans t={t} i18nKey="returns.card.sap" values={{ doc: ret.sapDocument }} components={{ d: <Ltr /> }} />
            </>
          )}
          {ret.issuedAt && (
            <>
              {' · '}
              <Trans t={t} i18nKey="returns.card.issued" values={{ at: timeOf(ret.issuedAt) }} components={{ a: <Ltr /> }} />
            </>
          )}
          {ret.receivedAt && (
            <>
              {' · '}
              <Trans t={t} i18nKey="returns.card.received" values={{ at: timeOf(ret.receivedAt) }} components={{ a: <Ltr /> }} />
            </>
          )}
          {/* A lapsed return says when it lapsed (the same stamp as its closing); any other final one when it closed. */}
          {ret.lapsedAt ? (
            <>
              {' · '}
              <Trans t={t} i18nKey="returns.card.lapsedAt" values={{ at: timeOf(ret.lapsedAt) }} components={{ a: <Ltr /> }} />
            </>
          ) : (
            ret.closedAt &&
            !ret.receivedAt && (
              <>
                {' · '}
                <Trans t={t} i18nKey="returns.card.closedAt" values={{ at: timeOf(ret.closedAt) }} components={{ a: <Ltr /> }} />
              </>
            )
          )}
        </p>
      )}
      {ret.state === 'refused' && (ret.refusalReasonCode || ret.refusalNote) && (
        <p className="break-words text-xs" data-dp-return-refusal="">
          {t('returns.card.refusalReason')} <bdi>{reasonName}</bdi>
          {ret.refusalNote && (
            <>
              {' · '}
              <bdi>{ret.refusalNote}</bdi>
            </>
          )}
        </p>
      )}
      {ret.lapsesOn && (
        <p className="text-xs" data-dp-return-lapses="">
          <Trans t={t} i18nKey="returns.card.lapsesOn" values={{ day: dayOf(ret.lapsesOn) }} components={{ d: <Ltr /> }} />
        </p>
      )}
      {ret.removedRows > 0 && (
        <p className="text-xs text-muted-foreground" data-dp-return-removed="">
          <Trans t={t} i18nKey="returns.card.removedRows" values={{ lines: qty(ret.removedRows) }} components={{ n: <Ltr /> }} />
        </p>
      )}
      {ret.pollError && status.state !== 'unanswered' && (
        <p className="break-words text-xs text-muted-foreground" data-dp-return-poll="">
          {t('returns.card.pollError')} <bdi>{ret.pollError}</bdi>
        </p>
      )}

      {/* One line of commands: opening first, the decision last. The decision shows only on the opened return, beside its lines. */}
      <div className="flex flex-wrap items-center gap-2" data-dp-return-actions="">
        <Button variant="outlined" onClick={onToggle} aria-expanded={open} data-dp-return-toggle="">
          {t(open ? 'returns.card.close' : 'returns.card.open')}
        </Button>
        {open && again && (
          <Button onClick={onResend} disabled={busy} data-dp-return-resend="">
            {t('returns.card.resend')}
          </Button>
        )}
        {open && decide && (
          <Button onClick={onApprove} disabled={busy || !lines || block !== null} data-dp-return-approve="">
            {t('returns.card.approve')}
          </Button>
        )}
        {open && mayRefuse(ret, mayApprove) && (
          <Button variant="outlined" onClick={onRefuse} disabled={busy} data-dp-return-refuse="">
            {t('returns.card.refuse')}
          </Button>
        )}
      </div>

      {open && linesFailed && <p className="text-xs">{t('returns.card.linesFailed')}</p>}
      {open && !linesFailed && !lines && <p className="text-xs text-muted-foreground">{t('returns.card.linesLoading')}</p>}
      {open && lines && (
        <>
          {decide && off.size > 0 && kept && (
            <p className="text-xs" data-dp-return-kept="">
              {block === 'empty' ? (
                t('returns.card.empty')
              ) : (
                <Trans t={t} i18nKey="returns.card.kept" values={{ rows: qty(kept.rows), qty: qty(kept.qty), value: money(kept.value) }} components={{ n: <Ltr />, q: <Ltr />, v: <Ltr /> }} />
              )}
            </p>
          )}
          {/* Four columns of fixed share, long words broken: the table never scrolls sideways, at a store's screen width too. */}
          <table className="w-full table-fixed text-xs" data-dp-return-lines="">
            <colgroup>
              <col />
              <col className="w-24" />
              <col className="w-24" />
              <col className="w-28" />
            </colgroup>
            <thead className="text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-1.5 pe-3 text-start font-medium">{t('returns.col.item')}</th>
                <th className="py-1.5 pe-3 text-end font-medium">{t('returns.col.units')}</th>
                <th className="py-1.5 pe-3 text-end font-medium">{t('returns.col.value')}</th>
                <th className="py-1.5 text-start font-medium">{t('returns.col.line')}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <LineRow key={l.lineId} line={l} state={ret.state} decide={decide} taken={off.has(l.lineId)} busy={busy} onTakeOff={() => onTakeOff(l.lineId)} />
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}

function LineRow({ line, state, decide, taken, busy, onTakeOff }: { line: ReturnLine; state: string; decide: boolean; taken: boolean; busy: boolean; onTakeOff: () => void }) {
  const { t } = useTranslation(NS)
  const sale = saleWords(line)
  const q = lineQuantities(state, line)
  // No longer in the return (taken off at approval, refused, lapsed), or taken off on this page: struck out, and said in words.
  const gone = line.removed || taken
  const lineState = (RETURN_LINE_STATES as readonly string[]).includes(line.state) ? line.state : 'unknown'
  return (
    <tr className="border-b border-border/50 align-top" data-dp-return-line={line.lineId} data-dp-return-line-off={gone ? '' : undefined}>
      <td className={`break-words py-1.5 pe-3 ${gone ? 'text-muted-foreground line-through' : ''}`}>
        <div>
          <Ltr>{line.item}</Ltr> <bdi>{line.itemName}</bdi>
        </div>
        <div className="text-muted-foreground">
          {sale.key === 'never' ? t('list.sale.never') : <Trans t={t} i18nKey="list.sale.days" values={{ days: String(sale.days) }} components={{ d: <Ltr /> }} />}
          {' · '}
          <Trans t={t} i18nKey="returns.line.others" values={{ stores: String(line.storesSelling30d) }} components={{ n: <Ltr /> }} />
          {line.expiry && (
            <>
              {' · '}
              <Trans t={t} i18nKey="returns.line.expiry" values={{ day: dayOf(line.expiry) }} components={{ d: <Ltr /> }} />
            </>
          )}
        </div>
      </td>
      <td className={`py-1.5 pe-3 text-end ${gone ? 'text-muted-foreground line-through' : ''}`}>
        <Ltr>{qty(line.qty)}</Ltr>
        {(['confirmed', 'issued', 'received'] as const).map((k) =>
          q[k] === null ? null : (
            <div key={k} className="text-muted-foreground" data-dp-return-line-qty={k}>
              <Trans t={t} i18nKey={`returns.line.${k}`} values={{ qty: qty(q[k]) }} components={{ q: <Ltr /> }} />
            </div>
          ),
        )}
      </td>
      <td className={`py-1.5 pe-3 text-end ${gone ? 'text-muted-foreground line-through' : ''}`}>
        <Ltr>{money(line.value)}</Ltr>
      </td>
      <td className="break-words py-1.5">
        {mayTakeOff(line, decide) ? (
          <div className="flex flex-col items-start gap-1">
            <Button variant="outlined" onClick={onTakeOff} disabled={busy} aria-pressed={taken} data-dp-return-line-remove="">
              {t(taken ? 'returns.line.restore' : 'returns.line.remove')}
            </Button>
            {taken && <span className="text-muted-foreground">{t('returns.line.off')}</span>}
          </div>
        ) : (
          line.state !== 'kept' && <span data-dp-return-line-state={lineState}>{t(`lineState.${lineState}`)}</span>
        )}
      </td>
    </tr>
  )
}

function RefuseDialog({
  ret,
  reasons,
  busy,
  onClose,
  onRefuse,
}: {
  ret: DeadReturn | null
  reasons: readonly ReturnRefusalReason[]
  busy: boolean
  onClose: () => void
  onRefuse: (reasonCode: string, note: string) => void
}) {
  const { t, i18n } = useTranslation(NS)
  const [reasonCode, setReasonCode] = useState('')
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const block = refuseBlock({ reasonCode, note }, reasons)
  return (
    <Modal
      open={!!ret}
      onClose={onClose}
      onShow={() => {
        setReasonCode('')
        setNote('')
        setTried(false)
      }}
      dismissable={!busy}
      title={t('returns.refuse.title', { store: fsi(ret?.store ?? '') })}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={busy}>
            {t('returns.refuse.cancel')}
          </Button>
          <Button
            onClick={() => {
              setTried(true)
              if (!block) onRefuse(reasonCode, note)
            }}
            disabled={busy}
            data-dp-refuse-confirm=""
          >
            {t('returns.refuse.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label={t('returns.refuse.reason')} error={tried && block === 'reason' ? t('returns.refuse.block.reason') : undefined}>
          <Select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)} className="w-full" data-dp-refuse-reason="">
            <option value="">{t('returns.refuse.pick')}</option>
            {reasons.map((r) => (
              <option key={r.code} value={r.code}>
                {fsi(localizedName(r, i18n.language) || t(`refuseReason.${(RETURN_REFUSAL_REASONS as readonly string[]).includes(r.code) ? r.code : 'unknown'}`))}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={t('returns.refuse.note')}
          hint={t('returns.refuse.noteHint', { max: fsi(String(NOTE_MAX)) })}
          error={tried && (block === 'note' || block === 'noteTooLong') ? t(`returns.refuse.block.${block}`, { max: fsi(String(NOTE_MAX)) }) : undefined}
        >
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={NOTE_MAX + 50} className="w-full" data-dp-refuse-note="" />
        </Field>
      </div>
    </Modal>
  )
}

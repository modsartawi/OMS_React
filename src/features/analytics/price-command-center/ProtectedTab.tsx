import { useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/core/api'
import { formatMoneyOfUnknownCurrency } from '@/core/money'
import type {
  ChangeProtectedBody,
  ProtectBody,
  ProtectedEntryView,
  ProtectedList,
  ProtectedReason,
  ProtectionOfferView,
} from '@/core/models/price-watch-protected'
import { usePermissions } from '@/core/permissions'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import type { Severity } from '@/core/ui/severity'
import { formatRange, fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import { canManagePriceWatch } from './access'
import { formatGapPercent } from './alerts'
import { protectedApi } from './api'
import { ChangeDialog, EndDialog, ProtectDialog, ProtectedRefusal, RenewDialog } from './ProtectedDialogs'
import {
  answerBody,
  dayOf,
  entryStanding,
  isSwitchedOff,
  listRequest,
  offerIsGone,
  PROTECTED_VIEWS,
  protectedViewOf,
  reasonName,
  withEntry,
  withoutOffer,
  type EntryListView,
  type EntryStanding,
  type ProtectedView,
} from './protected'

const NS = 'price-command-center'
/** Every protected-list read shares this prefix, so a change refreshes the lists, the share and the offers alike. */
const PROTECTED_KEY = ['price-watch', 'protected'] as const
const LIST_KEY = [...PROTECTED_KEY, 'list'] as const
const OFFERS_KEY = [...PROTECTED_KEY, 'offers'] as const

const STANDING_SEVERITY: Record<EntryStanding, Severity> = { inForce: 'ok', dueForReview: 'warn', ended: 'mute' }

/**
 * The Protected tab (oms 1055, BackOffice spec 4922): the products, brands and sub-categories a person has protected from
 * price alerts, with reason, note, review date, who and when; what is due for review (the caller's own entries past their
 * date, still in force); each category's protected share of sales; and the offers made to the caller when the same reason
 * keeps being given. Reads need View; protect, renew, change, end and answering an offer need Manage. Behind two server
 * switches: a switched-off list or offers read says so instead of failing.
 */
export default function ProtectedTab() {
  const { t } = useTranslation(NS)
  const [params, setParams] = useSearchParams()
  const view = protectedViewOf(params)
  const setView = (next: ProtectedView) => {
    const p = new URLSearchParams(params)
    p.set('view', next)
    setParams(p, { replace: true })
  }
  return (
    <div className="flex flex-col gap-3" data-protected="">
      <p className="text-sm text-muted-foreground">{t('protectedList.intro')}</p>
      <div role="group" aria-label={t('protectedList.view.label')} className="flex flex-wrap gap-1">
        {PROTECTED_VIEWS.map((v) => (
          <Chip key={v} on={view === v} onClick={() => setView(v)} data-protected-view={v}>
            {t(`protectedList.view.${v}`)}
          </Chip>
        ))}
      </div>
      {view === 'share' ? <ShareView /> : view === 'offers' ? <OffersView /> : <EntriesView view={view} />}
    </div>
  )
}

function SwitchedOff({ what }: { what: 'list' | 'offers' }) {
  const { t } = useTranslation(NS)
  return (
    <p className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm text-muted-foreground" data-protected-off={what}>
      {t(`protectedList.switchedOff.${what}`)}
    </p>
  )
}

function ReadFailed({ err }: { err: unknown }) {
  const { t } = useTranslation(NS)
  return <ErrorBanner className="p-3" title={t('protectedList.failed')} message={apiErrorMessage(err, t('protectedList.failedHint'))} />
}

function useReasons(enabled: boolean) {
  return useQuery({ queryKey: [...PROTECTED_KEY, 'reasons'], queryFn: () => protectedApi.reasons(), retry: false, enabled })
}

type Editing =
  | { kind: 'protect' }
  | { kind: 'renew'; entry: ProtectedEntryView }
  | { kind: 'change'; entry: ProtectedEntryView }
  | { kind: 'end'; entry: ProtectedEntryView }

/** The entries: live (default), all with the ended ones, or "to review" (the caller's own, past their date). */
function EntriesView({ view }: { view: EntryListView }) {
  const { t } = useTranslation(NS)
  const client = useQueryClient()
  const canManage = canManagePriceWatch(usePermissions())
  const query = listRequest(view)
  const list = useQuery({ queryKey: [...LIST_KEY, query], queryFn: () => protectedApi.list(query), retry: false })
  const reasons = useReasons(canManage)
  const [editing, setEditing] = useState<Editing | null>(null)

  const done = (sentence: string) => {
    setEditing(null)
    toast.success(sentence)
    void client.invalidateQueries({ queryKey: PROTECTED_KEY })
  }
  const send = useMutation({
    mutationFn: async (job: { editing: Editing; body?: ProtectBody | ChangeProtectedBody | string }) => {
      const e = job.editing
      if (e.kind === 'protect') return protectedApi.protect(job.body as ProtectBody)
      if (e.kind === 'renew') return protectedApi.renew(e.entry.entryId, { reviewDate: job.body as string })
      if (e.kind === 'change') return protectedApi.change(e.entry.entryId, job.body as ChangeProtectedBody)
      return protectedApi.end(e.entry.entryId)
    },
    onSuccess: (_, job) => done(t(`protectedList.done.${job.editing.kind}`)),
  })
  const open = (next: Editing) => {
    send.reset()
    setEditing(next)
  }
  const shared = { busy: send.isPending, error: send.error, onEdit: () => send.error && send.reset(), onClose: () => setEditing(null) }

  if (list.isError) return isSwitchedOff(list.error) ? <SwitchedOff what="list" /> : <ReadFailed err={list.error} />
  if (list.isPending) return <p className="text-sm text-muted-foreground">{t('protectedList.loading')}</p>
  const data = list.data
  const rows = data.entries
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground" data-protected-count={rows.length}>
          {t('protectedList.count', { n: fsi(formatFigure(rows.length)) })}
          {data.dueForReview > 0 && view !== 'review' && <> {t('protectedList.dueCount', { n: fsi(formatFigure(data.dueForReview)) })}</>}
        </p>
        {canManage && (
          <Button variant="primary" onClick={() => open({ kind: 'protect' })} disabled={!reasons.data} data-protected-add="">
            {t('protectedList.add')}
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm text-muted-foreground" data-protected-empty={view}>
          {t(`protectedList.empty.${view}`)}
        </p>
      ) : (
        <EntriesTable rows={rows} canManage={canManage} canChange={!!reasons.data} onEdit={open} />
      )}
      {editing?.kind === 'protect' && (
        <ProtectDialog
          title={t('protectedList.protect.title')}
          confirmLabel={t('protectedList.protect.confirm')}
          initial={{ scopeKind: 'PRODUCT', scopeValue: '', reason: '', note: '', reviewDate: dayOf(data.defaultReviewDate) }}
          reasons={reasons.data ?? []}
          maxReviewDate={data.maxReviewDate}
          onConfirm={(body) => send.mutate({ editing, body })}
          {...shared}
        />
      )}
      {editing?.kind === 'renew' && (
        <RenewDialog
          entry={editing.entry}
          defaultReviewDate={data.defaultReviewDate}
          maxReviewDate={data.maxReviewDate}
          onConfirm={(day) => send.mutate({ editing, body: day })}
          {...shared}
        />
      )}
      {editing?.kind === 'change' && (
        <ChangeDialog
          entry={editing.entry}
          reasons={reasons.data ?? []}
          maxReviewDate={data.maxReviewDate}
          onConfirm={(body) => send.mutate({ editing, body })}
          {...shared}
        />
      )}
      {editing?.kind === 'end' && (
        <EndDialog entry={editing.entry} maxReviewDate={data.maxReviewDate} onConfirm={() => send.mutate({ editing })} {...shared} />
      )}
    </>
  )
}

/** The entries, one row each: scope, reason and note, review date and standing, who and when, and the actions. */
export function EntriesTable({ rows, canManage, canChange, onEdit }: {
  rows: readonly ProtectedEntryView[]
  canManage: boolean
  /** Change needs the reasons read; Renew and End do not. */
  canChange: boolean
  onEdit: (editing: Editing) => void
}) {
  const { t, i18n } = useTranslation(NS)
  const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
  const td = 'px-2 py-2 align-top'
  return (
    <div className="overflow-x-auto rounded-lg border border-border/60">
      <table className="w-full text-sm" data-protected-table="">
        <thead className="bg-muted/40">
          <tr>
            <th className={th}>{t('protectedList.columns.scope')}</th>
            <th className={th}>{t('protectedList.columns.reason')}</th>
            <th className={th}>{t('protectedList.columns.review')}</th>
            <th className={th}>{t('protectedList.columns.who')}</th>
            {canManage && <th className={th}>{t('protectedList.columns.actions')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const standing = entryStanding(e)
            return (
              <tr key={e.entryId} className="border-t border-border/60" data-protected-row={e.entryId} data-protected-standing={standing}>
                <td className={td}>
                  <div className="text-xs text-muted-foreground">{t(`protectedList.scope.${e.scopeKind}`)}</div>
                  <div className="font-mono text-xs font-medium">
                    <Ltr>{e.scopeValue}</Ltr>
                  </div>
                  {e.scopeKind !== 'PRODUCT' && (
                    <div className="text-xs text-muted-foreground">{t('protectedList.products', { n: fsi(formatFigure(e.productCount)) })}</div>
                  )}
                </td>
                <td className={td}>
                  <div>{reasonName(e.reasonNameEn, e.reasonNameAr, i18n.language) || <Ltr>{e.reasonCode}</Ltr>}</div>
                  {e.note && (
                    <div className="max-w-md whitespace-pre-wrap break-words text-xs text-muted-foreground" dir="auto" data-protected-row-note="">
                      {e.note}
                    </div>
                  )}
                </td>
                <td className={td}>
                  <div className="tabular-nums">
                    <Ltr>{dayOf(e.reviewDate)}</Ltr>
                  </div>
                  <StatusBadge sev={STANDING_SEVERITY[standing]}>{t(`protectedList.standing.${standing}`)}</StatusBadge>
                </td>
                <td className={td + ' text-xs'}>
                  <div>
                    {t('protectedList.addedBy')} <bdi>{e.addedBy}</bdi> · <Ltr>{formatDateTime(e.addedAt)}</Ltr>
                  </div>
                  {e.endedAt && (
                    <div className="text-muted-foreground">
                      {t('protectedList.endedBy')} <bdi>{e.endedBy}</bdi> · <Ltr>{formatDateTime(e.endedAt)}</Ltr>
                    </div>
                  )}
                  {e.ownerUserId && (
                    <div className="text-muted-foreground">
                      {t('protectedList.owner')} <bdi>{e.ownerUserId}</bdi>
                    </div>
                  )}
                </td>
                {canManage && (
                  <td className={td}>
                    {e.isLive && (
                      <div className="flex flex-wrap gap-1.5">
                        <Button variant="outlined" onClick={() => onEdit({ kind: 'renew', entry: e })} data-protected-renew={e.entryId}>
                          {t('protectedList.renew.action')}
                        </Button>
                        {canChange && (
                          <Button variant="outlined" onClick={() => onEdit({ kind: 'change', entry: e })} data-protected-change={e.entryId}>
                            {t('protectedList.change.action')}
                          </Button>
                        )}
                        <Button variant="text" onClick={() => onEdit({ kind: 'end', entry: e })} data-protected-end={e.entryId}>
                          {t('protectedList.end.action')}
                        </Button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/** Each category's share of thirty-day sales that the protected list covers, largest first (as the server orders it). */
function ShareView() {
  const { t, i18n } = useTranslation(NS)
  const share = useQuery({ queryKey: [...PROTECTED_KEY, 'share'], queryFn: () => protectedApi.share(), retry: false })
  if (share.isError) return isSwitchedOff(share.error) ? <SwitchedOff what="list" /> : <ReadFailed err={share.error} />
  if (share.isPending) return <p className="text-sm text-muted-foreground">{t('protectedList.loading')}</p>
  const rows = share.data.categories
  // Before the evaluator's daily window is read the server sends no categories and says so (BO spec 4922 review fix):
  // its note, not an empty table.
  if (share.data.isRead === false)
    return (
      <p className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm text-muted-foreground" data-protected-share-unread="">
        <bdi>{reasonName(share.data.noteEn ?? '', share.data.noteAr ?? '', i18n.language) || t('protectedList.share.notRead')}</bdi>
      </p>
    )
  const th = 'px-2 py-1.5 text-start text-xs font-medium text-muted-foreground'
  const td = 'px-2 py-2 align-top tabular-nums'
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {t('protectedList.share.window', { range: fsi(formatRange(dayOf(share.data.from), dayOf(share.data.to))) })}
      </p>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm text-muted-foreground" data-protected-empty="share">
          {t('protectedList.empty.share')}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-sm" data-protected-share="">
            <thead className="bg-muted/40">
              <tr>
                <th className={th}>{t('protectedList.share.category')}</th>
                <th className={th}>{t('protectedList.share.sales')}</th>
                <th className={th}>{t('protectedList.share.protectedSales')}</th>
                <th className={th}>{t('protectedList.share.percent')}</th>
                <th className={th}>{t('protectedList.share.products')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.categoryCode} className="border-t border-border/60" data-protected-share-row={r.categoryCode}>
                  <td className="px-2 py-2 align-top">
                    <bdi>{r.categoryName}</bdi>{' '}
                    <span className="font-mono text-xs text-muted-foreground">
                      <Ltr>{r.categoryCode}</Ltr>
                    </span>
                  </td>
                  <td className={td}>
                    <Ltr>{formatMoneyOfUnknownCurrency(r.salesValue)}</Ltr>
                  </td>
                  <td className={td}>
                    <Ltr>{formatMoneyOfUnknownCurrency(r.protectedSalesValue)}</Ltr>
                  </td>
                  <td className={td + ' font-medium'}>
                    <Ltr>{`${r.sharePercent.toFixed(1)}%`}</Ltr>
                  </td>
                  <td className={td}>
                    <Ltr>{formatFigure(r.protectedProducts)}</Ltr>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/**
 * A confirmed or changed offer: its entry is put into the protected lists on screen at once (read by its id), then every
 * protected read is refreshed. Not the "to review" list: a new entry is not past its date.
 */
async function showEntryAtOnce(client: QueryClient, entryId: string) {
  if (!entryId) return
  try {
    const entry = await protectedApi.entry(entryId)
    for (const state of ['live', 'all'] as const)
      client.setQueryData<ProtectedList>([...LIST_KEY, listRequest(state)], (list) => withEntry(list, entry))
  } catch {
    // The refresh below shows it anyway.
  }
}

type Answering = { kind: 'change'; offer: ProtectionOfferView }

/** The offers made to the caller, each with its scope, reason and the decisions it rests on; confirm, change or decline. */
function OffersView() {
  const { t, i18n } = useTranslation(NS)
  const client = useQueryClient()
  const canManage = canManagePriceWatch(usePermissions())
  const offers = useQuery({ queryKey: OFFERS_KEY, queryFn: () => protectedApi.myOffers(), retry: false })
  const reasons = useReasons(canManage)
  const [answering, setAnswering] = useState<Answering | null>(null)
  const [refusal, setRefusal] = useState<{ err: unknown; offer: ProtectionOfferView } | null>(null)
  const answer = useMutation({
    mutationFn: (job: { offer: ProtectionOfferView; body: ReturnType<typeof answerBody> }) => protectedApi.answer(job.offer.offerId, job.body),
    onSuccess: async (answered, job) => {
      setAnswering(null)
      setRefusal(null)
      client.setQueryData<ProtectionOfferView[]>(OFFERS_KEY, (list) => withoutOffer(list, job.offer.offerId))
      toast.success(t(`protectedList.offers.done.${job.body.answer}`))
      await showEntryAtOnce(client, answered.entryId)
      void client.invalidateQueries({ queryKey: PROTECTED_KEY })
    },
    onError: (err, job) => {
      // An offer no longer there to answer (unknown, answered, not the caller's) leaves the screen, and the offers are
      // read again; the refusal still says why.
      if (offerIsGone(err)) {
        setAnswering(null)
        client.setQueryData<ProtectionOfferView[]>(OFFERS_KEY, (list) => withoutOffer(list, job.offer.offerId))
        void client.invalidateQueries({ queryKey: OFFERS_KEY })
        setRefusal({ err, offer: job.offer })
        return
      }
      if (job.body.answer !== 'CHANGE') setRefusal({ err, offer: job.offer })
    },
  })

  if (offers.isError) return isSwitchedOff(offers.error) ? <SwitchedOff what="offers" /> : <ReadFailed err={offers.error} />
  if (offers.isPending) return <p className="text-sm text-muted-foreground">{t('protectedList.loading')}</p>
  const open = offers.data.filter((o) => o.status === 'OFFERED')
  const busyId = answer.isPending ? answer.variables?.offer.offerId : null
  return (
    <>
      <p className="text-xs text-muted-foreground">{t('protectedList.offers.intro')}</p>
      {refusal && <ProtectedRefusal err={refusal.err} scope={refusal.offer.scopeKind} maxReviewDate={refusal.offer.maxReviewDate} />}
      {open.length === 0 ? (
        <p className="rounded-lg border border-border/60 bg-card/40 p-4 text-sm text-muted-foreground" data-protected-empty="offers">
          {t('protectedList.empty.offers')}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {open.map((o) => (
            <li key={o.offerId} className="rounded-lg border border-border/60 bg-card/40 p-3" data-protected-offer={o.offerId}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">
                    {t(`protectedList.scope.${o.scopeKind}`)}{' '}
                    <span className="font-mono">
                      <Ltr>{o.scopeValue}</Ltr>
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {t('protectedList.offers.because', {
                      reason: fsi(reasonName(o.reasonNameEn, o.reasonNameAr, i18n.language) || o.reasonCode),
                      n: fsi(formatFigure(o.decisionCount)),
                      range: fsi(formatRange(dayOf(o.firstDecisionAt), dayOf(o.lastDecisionAt))),
                    })}
                  </div>
                </div>
                {canManage && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      variant="primary"
                      disabled={!!busyId}
                      onClick={() => {
                        setRefusal(null)
                        answer.mutate({ offer: o, body: answerBody('CONFIRM') })
                      }}
                      data-offer-confirm={o.offerId}
                    >
                      {busyId === o.offerId && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
                      {t('protectedList.offers.confirm')}
                    </Button>
                    <Button
                      variant="outlined"
                      disabled={!!busyId || !reasons.data}
                      onClick={() => {
                        answer.reset()
                        setRefusal(null)
                        setAnswering({ kind: 'change', offer: o })
                      }}
                      data-offer-change={o.offerId}
                    >
                      {t('protectedList.offers.change')}
                    </Button>
                    <Button
                      variant="text"
                      disabled={!!busyId}
                      onClick={() => {
                        setRefusal(null)
                        answer.mutate({ offer: o, body: answerBody('DECLINE') })
                      }}
                      data-offer-decline={o.offerId}
                    >
                      {t('protectedList.offers.decline')}
                    </Button>
                  </div>
                )}
              </div>
              <OfferDecisions offer={o} />
            </li>
          ))}
        </ul>
      )}
      {answering && (
        <ProtectDialog
          key={answering.offer.offerId}
          title={t('protectedList.offers.changeTitle')}
          confirmLabel={t('protectedList.offers.changeConfirm')}
          initial={{
            scopeKind: answering.offer.scopeKind,
            scopeValue: answering.offer.scopeValue,
            reason: (reasons.data ?? []).some((r: ProtectedReason) => r.reasonCode === answering.offer.reasonCode) ? answering.offer.reasonCode : '',
            note: '',
            reviewDate: dayOf(answering.offer.defaultReviewDate),
          }}
          reasons={reasons.data ?? []}
          maxReviewDate={answering.offer.maxReviewDate}
          busy={answer.isPending}
          error={answer.error}
          onEdit={() => answer.error && answer.reset()}
          onConfirm={(body) => answer.mutate({ offer: answering.offer, body: answerBody('CHANGE', body) })}
          onClose={() => setAnswering(null)}
        />
      )}
    </>
  )
}

/** The dismissals an offer rests on, newest first (a note only when the reader wrote it). */
function OfferDecisions({ offer }: { offer: ProtectionOfferView }) {
  const { t } = useTranslation(NS)
  if (offer.decisions.length === 0) return null
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs text-muted-foreground">{t('protectedList.offers.decisions', { n: fsi(formatFigure(offer.decisions.length)) })}</summary>
      <ul className="mt-1 flex flex-col gap-1 text-xs" data-offer-decisions={offer.offerId}>
        {offer.decisions.map((d) => (
          <li key={d.eventId} className="flex flex-wrap gap-x-3">
            <span className="font-mono">
              <Ltr>{d.materialNumber}</Ltr>
            </span>
            <span className="font-mono text-muted-foreground">
              <Ltr>{d.competitorCode}</Ltr>
            </span>
            <span className="tabular-nums">
              <Ltr>{formatGapPercent(d.gapPercent)}</Ltr>
            </span>
            <span className="text-muted-foreground">
              <bdi>{d.decidedBy}</bdi> · <Ltr>{formatDateTime(d.decidedAt)}</Ltr>
            </span>
            {d.note && (
              <span className="text-muted-foreground" dir="auto">
                {d.note}
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { Ban, Check } from 'lucide-react'
import { ApiError } from '@/core/api'
import AttachmentsPanel from '@/core/attachments/AttachmentsPanel'
import { READ_ON_EVERY_OPENING, rereadAttachments } from '@/core/attachments/api'
import { canReadAttachmentCategory } from '@/core/attachments/access'
import type { AttachmentsPanelWords } from '@/core/attachments/panel-words'
import { useAttachmentUploads } from '@/core/attachments/upload-store'
import { usePermissions } from '@/core/permissions'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { canAnswerCancellation, canOpenStoreCancellation, canReadCancellation } from './access'
import { IC_KEY, IC_KEYS, icApi, icAttachmentTarget } from './api'
import { Age, Amounts, Day, Failed, IcFrame, IcOff, Loading, Money, NS, Payer, Refusal, StateBadge, useIc, useIcAccess, WaitBadge } from './parts'
import { icStoreHref, icTeamHref } from './paths'
import { canWithdraw, NOTE_MAX, noteBlock, reasonLabel, rejectBlock, rejectionLabel, requestReasonLabel, timeOf } from './rules'
import { Withdraw } from './Withdraw'
import { IC_ATTACHMENT_CATEGORY, IC_EVENT_KINDS, type IcAccess, type IcEvent, type IcRequest } from './wire'

/**
 * Insurance invoice cancellation — one request (oms 1060, BackOffice 4961-4963): the invoice (payer, the claim and the total),
 * the store's reason and note, its state with the due day (overdue said in words), the invoice's lines and whether a return
 * of it reached head office from the till (shown, never enforced), the files, and what happened. The store's reader
 * withdraws a waiting one; the insurance team (`InsuranceCancellation:02`) executes it or rejects it with a reason of the
 * server's list — without that grant the answer is not drawn at all. Behind 01, 02 or 03.
 */
export default function RequestPage() {
  const { t } = useIc()
  return (
    <IcFrame>
      <ScreenGate can={canReadCancellation} ns={NS} t={(k) => t(k)} title={t('request.title')} subtitle={t('request.subtitle')}>
        <OneRequest />
      </ScreenGate>
    </IcFrame>
  )
}

function OneRequest() {
  const { requestId = '' } = useParams()
  const { access, off } = useIcAccess()
  const one = useQuery({ queryKey: IC_KEYS.one(requestId), queryFn: () => icApi.get(requestId), retry: false, enabled: requestId !== '' })
  if (off || (one.error instanceof ApiError && one.error.statusCode === 404 && !one.data)) return <IcOff />
  if (one.isError && !one.data) return <Failed error={one.error} />
  if (!one.data) return <Loading />
  return <RequestView request={one.data} access={access.data} />
}

function RequestView({ request: r, access }: { request: IcRequest; access: IcAccess | undefined }) {
  const { t, lang } = useIc()
  const permissions = usePermissions()
  const mayAnswer = canAnswerCancellation(permissions) && r.state === 'Waiting'
  const isStoreReader = !!access && access.canRaise && access.stores.includes(r.store)
  return (
    <div className="flex min-w-0 flex-col gap-3" data-ic-request-page={r.requestId}>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {canOpenStoreCancellation(permissions) && (
          <Link to={icStoreHref(lang)} className="text-primary underline-offset-2 hover:underline" data-ic-back="store">
            {t('request.backToStore')}
          </Link>
        )}
        {canAnswerCancellation(permissions) && (
          <Link to={icTeamHref(lang)} className="text-primary underline-offset-2 hover:underline" data-ic-back="team">
            {t('request.backToTeam')}
          </Link>
        )}
      </div>

      <section className={'flex min-w-0 flex-col gap-2 rounded-lg border p-3 ' + (r.overdue ? 'border-danger-border' : 'border-border')}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StateBadge state={r.state} />
          <WaitBadge request={r} />
          <span className="text-xs">
            <Ltr>{r.store}</Ltr>
          </span>
          <span className="text-xs text-muted-foreground">
            {t('request.raisedBy', { user: fsi(r.raisedBy), time: fsi(timeOf(r.raisedTime)) })}
          </span>
          <span className="text-xs text-muted-foreground">
            {r.state === 'Waiting' ? t('store.waitingFor') : t('store.answeredAfter')} <Age hours={r.ageHours} />
          </span>
        </div>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
          <span className="min-w-0 break-words">
            <span className="text-xs text-muted-foreground">{t('request.invoice')} </span>
            <Ltr>{r.trxNumber}</Ltr>
          </span>
          <span className="text-xs text-muted-foreground">
            <Day stamp={r.invoiceDay} />
          </span>
          <Payer code={r.payerCode} name={r.payerName} />
        </div>
        <Amounts r={r} />
        <p className="min-w-0 break-words text-sm">
          <span className="text-xs text-muted-foreground">{t('request.reason')}: </span>
          <bdi>{requestReasonLabel(r, lang)}</bdi>
        </p>
        {r.note && (
          <p className="min-w-0 break-words text-sm">
            <span className="text-xs text-muted-foreground">{t('request.note')}: </span>
            <bdi>{r.note}</bdi>
          </p>
        )}
        {r.oldNumber && (
          <p className="text-xs text-muted-foreground">
            {t('request.oldNumber')} <Ltr>{r.oldNumber}</Ltr>
          </p>
        )}
        {(r.state === 'Executed' || r.state === 'Rejected' || r.state === 'Withdrawn') && (
          <div className="flex min-w-0 flex-col gap-0.5 border-t border-border/60 pt-2 text-sm" data-ic-answered={r.state}>
            <span className="text-xs text-muted-foreground">
              {t(`request.closed.${r.state}`, { user: fsi(r.answeredBy), time: fsi(timeOf(r.answeredTime)) })}
            </span>
            {r.state === 'Rejected' && (
              <span className="min-w-0 break-words">
                <span className="text-xs text-muted-foreground">{t('request.rejectedBecause')} </span>
                <bdi>{rejectionLabel(r, lang)}</bdi>
              </span>
            )}
            {r.answerNote && (
              <span className="min-w-0 break-words">
                <bdi>{r.answerNote}</bdi>
              </span>
            )}
          </div>
        )}
        {canWithdraw(r, access) && <Withdraw requestId={r.requestId} />}
      </section>

      {mayAnswer && <Answer requestId={r.requestId} />}

      <InvoiceFacts request={r} />
      <Documents request={r} canAdd={isStoreReader || canAnswerCancellation(permissions)} />
      <Events events={r.events} />
    </div>
  )
}

/** The insurance team's answer: executed (an optional note), or rejected with a reason of the REJECTION list. */
function Answer({ requestId }: { requestId: string }) {
  const { t, lang } = useIc()
  const queryClient = useQueryClient()
  const reasons = useQuery({ queryKey: IC_KEYS.reasons('REJECTION'), queryFn: () => icApi.reasons('REJECTION'), retry: false, staleTime: 3_600_000 })
  const list = reasons.data ?? []
  const [executeNote, setExecuteNote] = useState('')
  const [reasonCode, setReasonCode] = useState('')
  const [rejectNote, setRejectNote] = useState('')
  const sending = useRef(false)
  const settled = (next: IcRequest) => {
    queryClient.setQueryData(IC_KEYS.one(next.requestId), next)
    void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'list'] })
    void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'invoices'] })
  }
  const execute = useMutation({
    mutationFn: () => icApi.execute(requestId, executeNote.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('answer.executed'))
      settled(next)
    },
  })
  const reject = useMutation({
    mutationFn: () => icApi.reject(requestId, reasonCode, rejectNote.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('answer.rejected'))
      settled(next)
    },
  })
  const executeBlock = noteBlock(executeNote)
  const rejectBlocked = rejectBlock(reasonCode, rejectNote, list)
  const picked = list.find((r) => r.code === reasonCode)
  const busy = execute.isPending || reject.isPending
  const go = (m: typeof execute) => {
    if (sending.current) return
    sending.current = true
    m.mutate()
  }
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3" data-ic-answer="">
      <h2 className="text-sm font-semibold">{t('answer.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('answer.hint')}</p>
      <div className="flex min-w-0 flex-col gap-2">
        <Field label={t('answer.executeNote')} className="min-w-0">
          <Textarea value={executeNote} onChange={(e) => setExecuteNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-ic-execute-note="" />
        </Field>
        {execute.isError && <Refusal error={execute.error} titleKey="answer.refusedTitle" />}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {executeBlock && (
            <span className="text-xs text-muted-foreground" data-ic-execute-block={executeBlock}>
              {t(`block.${executeBlock}`)}
            </span>
          )}
          <Button onClick={() => go(execute)} disabled={executeBlock !== null || busy} data-ic-execute="">
            <Check className="h-3.5 w-3.5" aria-hidden />
            {t('answer.execute')}
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-3">
        <div className="flex min-w-0 flex-wrap items-start gap-3">
          <Field label={t('answer.rejectReason')} className="min-w-0 max-w-full">
            <Select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)} className="max-w-full" data-ic-reject-reason="">
              <option value="">{t('answer.pickReason')}</option>
              {list.map((r) => (
                <option key={r.code} value={r.code}>
                  {fsi(reasonLabel(r, lang))}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={picked?.needsNote ? t('raise.noteRequired') : t('raise.noteOptional')} className="min-w-0 flex-1 basis-56">
            <Textarea value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-ic-reject-note="" />
          </Field>
        </div>
        {reasons.isError && <Failed error={reasons.error} />}
        {reject.isError && <Refusal error={reject.error} titleKey="answer.refusedTitle" />}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {rejectBlocked && (
            <span className="text-xs text-muted-foreground" data-ic-block={rejectBlocked}>
              {t(`answer.block.${rejectBlocked}`)}
            </span>
          )}
          <Button variant="danger" onClick={() => go(reject)} disabled={rejectBlocked !== null || busy} data-ic-reject="">
            <Ban className="h-3.5 w-3.5" aria-hidden />
            {t('answer.reject')}
          </Button>
        </div>
      </div>
    </section>
  )
}

/** The invoice's lines, and whether a return of it reached head office from the till (shown, never enforced). */
function InvoiceFacts({ request: r }: { request: IcRequest }) {
  const { t } = useIc()
  const returnState = r.invoiceFactsUnread ? 'unread' : r.returnExists ? 'yes' : 'no'
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-ic-facts="">
      <h2 className="text-sm font-semibold">{t('facts.title')}</h2>
      <p className={'text-sm ' + (returnState === 'yes' ? 'font-medium' : 'text-muted-foreground')} data-ic-return={returnState}>
        {t(`facts.return.${returnState}`)}
      </p>
      {r.returns.length > 0 && (
        <ul className="flex min-w-0 flex-col gap-1 text-sm">
          {r.returns.map((x) => (
            <li key={x.trxNumber} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <Ltr>{x.trxNumber}</Ltr>
              <span className="text-xs text-muted-foreground">
                <Day stamp={x.day} />
              </span>
              <Money value={x.amount} currency={r.currency} />
            </li>
          ))}
        </ul>
      )}
      {!r.invoiceFactsUnread &&
        (r.lines.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t('facts.noLines')}</p>
        ) : (
          <ul className="flex min-w-0 flex-col divide-y divide-border/60 text-sm" data-ic-lines="">
            {r.lines.map((l) => (
              <li key={l.lineNumber} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1">
                <span className="min-w-0 break-words">
                  <Ltr>{l.item}</Ltr> <bdi>{l.description}</bdi>
                </span>
                <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
                  {t('facts.qty', { qty: fsi(String(l.qty)) })}
                  <Money value={l.amount} currency={r.currency} />
                </span>
              </li>
            ))}
          </ul>
        ))}
    </section>
  )
}

/** The request's files (the attachment register, category `INSURANCE_CANCEL`): read with the category grant. */
function Documents({ request, canAdd }: { request: IcRequest; canAdd: boolean }) {
  const { t } = useIc()
  const permissions = usePermissions()
  const queryClient = useQueryClient()
  const target = useMemo(() => icAttachmentTarget(request.requestId), [request.requestId])
  const clearSettled = useAttachmentUploads((s) => s.clearSettled)
  useEffect(() => () => clearSettled({ ownerKind: target.ownerKind, ownerKey: target.ownerKey }), [clearSettled, target])
  const words = useMemo<AttachmentsPanelWords>(
    () => ({
      loading: t('documents.loading'),
      empty: t('documents.empty'),
      listRefused: t('documents.listRefused'),
      listFailed: t('documents.listFailed'),
      sourceColumn: t('documents.source'),
      previewRegion: t('documents.previewRegion'),
      noSelection: t('documents.noSelection'),
      previewLoading: t('documents.previewLoading'),
      previewAlt: (fileName) => t('documents.previewAlt', { fileName: fsi(fileName) }),
      previewFailed: t('documents.previewFailed'),
      addRegion: t('documents.addRegion'),
      addButton: t('documents.addButton'),
      addFailed: t('documents.addFailed'),
      addCaptionLabel: t('documents.captionLabel'),
      addCaptionHint: t('documents.captionHint'),
      withdrawTitle: t('documents.withdrawTitle'),
      withdrawFinal: t('documents.withdrawFinal'),
      withdrawNoteRequired: t('documents.withdrawNoteRequired'),
      withdrawConfirm: t('documents.withdrawConfirm'),
      withdrawFailed: t('documents.withdrawFailed'),
      withdrawGone: (fileName) => t('documents.withdrawGone', { fileName: fsi(fileName) }),
      withdrawForbidden: t('documents.withdrawForbidden'),
    }),
    [t],
  )
  if (!canReadAttachmentCategory(permissions, IC_ATTACHMENT_CATEGORY))
    return (
      <p className="text-xs text-muted-foreground" data-ic-documents-denied="">
        {t('documents.noGrant')}
      </p>
    )
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-ic-documents="">
      <h2 className="text-sm font-semibold">{t('documents.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('documents.hint')}</p>
      <AttachmentsPanel
        key={request.requestId}
        target={target}
        freshness={READ_ON_EVERY_OPENING}
        captioned
        reasons={[]}
        words={words}
        addOffered={canAdd}
        withdrawOffered={false}
        onChanged={() => void rereadAttachments(queryClient, target)}
      />
    </section>
  )
}

const KNOWN_EVENTS: readonly string[] = IC_EVENT_KINDS

/** What happened, oldest first: each event's words, its note (free text), who and when. */
function Events({ events }: { events: IcEvent[] }) {
  const { t } = useIc()
  return (
    <section className="flex min-w-0 flex-col gap-2" data-ic-events="">
      <h2 className="text-sm font-semibold">{t('event.title')}</h2>
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('event.empty')}</p>
      ) : (
        <ol className="flex min-w-0 flex-col gap-1.5 border-s border-border ps-3">
          {events.map((e, i) => (
            <li key={i} className="flex min-w-0 flex-col gap-0.5 text-sm" data-ic-event={e.kind}>
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{KNOWN_EVENTS.includes(e.kind) ? t(`event.${e.kind}`) : t('event.other')}</span>
                <span className="text-xs text-muted-foreground">
                  <Ltr>{timeOf(e.time)}</Ltr>
                </span>
                {e.by && <span className="text-xs text-muted-foreground">{t('event.by', { user: fsi(e.by) })}</span>}
              </span>
              {e.note && (
                <span className="break-words text-xs">
                  <bdi>{e.note}</bdi>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

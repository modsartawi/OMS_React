import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Ban, HandCoins, Loader2, PackageCheck, Send } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import AttachmentsPanel from '@/core/attachments/AttachmentsPanel'
import { READ_ON_EVERY_OPENING, rereadAttachments } from '@/core/attachments/api'
import { canReadAttachmentCategory } from '@/core/attachments/access'
import type { AttachmentsPanelWords } from '@/core/attachments/panel-words'
import { useAttachmentUploads } from '@/core/attachments/upload-store'
import type { SrAccess, SrEvent, SrRequest } from '@/core/models/special-requests'
import { SR_EVENT_KINDS, SR_REFUSALS } from '@/core/models/special-requests'
import { usePermissions } from '@/core/permissions'
import { canOpenSpecialRequest } from '@/core/special-requests/access'
import { srBackHref } from '@/core/special-requests/lists'
import { canActOn, confirmableLines, dayOf, handOverLines, offeredActions } from '@/core/special-requests/requests'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { notify } from '@/core/services/notify'
import { formatPair, fsi } from '@/core/util/bidi'
import { SR_ATTACHMENT_CATEGORY, SR_KEY, SR_KEYS, srApi, srAttachmentTarget } from './api'
import { cancelBlock, handOverBlock, NOTE_MAX } from './form'
import { Customer, LineItem, LineState, NS, RefusalBanner, RequestBadge, SrFrame, SrOff, StorePair, useSr, useSrAccess } from './parts'

/**
 * Special requests — one request's page (oms 1047, BackOffice spec 4780): its customer (masked for a reader outside the
 * store), its lines each with its state in words, what happened, the documents, and the actions its state allows to the
 * store's own staff: answer the insurance team, hand over with the till receipt's number, cancel with a reason. Read fresh
 * on every opening (the server answers stock, the planner and the delivery record on read). Every door checks again.
 */
export default function RequestPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate can={canOpenSpecialRequest} ns={NS} t={(k) => t(k)} title={t('request.title')} subtitle={t('request.subtitle')}>
        <RequestBody />
      </ScreenGate>
    </SrFrame>
  )
}

function RequestBody() {
  const { t, lang } = useSr()
  const { requestId = '' } = useParams()
  const { access, off } = useSrAccess()
  const request = useQuery({ queryKey: SR_KEYS.one(requestId), queryFn: () => srApi.get(requestId), retry: false, enabled: !off })
  const back = (
    <Link to={srBackHref(access.data, lang)} className="inline-flex items-center gap-1 text-sm text-primary hover:underline" data-sr-back="">
      <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
      {t('request.back')}
    </Link>
  )
  if (off) return <SrOff />
  if (request.isError) {
    const notFound = apiErrorCode(request.error) === SR_REFUSALS.notFound
    return (
      <div className="flex flex-col gap-3">
        {back}
        <ErrorBanner className="p-2.5" title={t('failedTitle')} message={notFound ? t('request.notFound') : apiErrorMessage(request.error, t('failed'))} />
      </div>
    )
  }
  if (!request.data) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-request-page={request.data.requestId}>
      {back}
      <RequestView request={request.data} access={access.data} />
    </div>
  )
}

function RequestView({ request, access }: { request: SrRequest; access: SrAccess | undefined }) {
  const { t } = useSr()
  const acts = offeredActions(request, access)
  const mine = canActOn(request, access)
  const confirmable = new Set(confirmableLines(request, access).map((l) => l.lineId))
  return (
    <>
      <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sr-header="">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <RequestBadge request={request} />
          <span className="text-xs text-muted-foreground">{t(`kind.${request.kind}`, { defaultValue: request.kind })}</span>
          <span className="text-xs">
            <StorePair request={request} />
          </span>
          <span className="text-xs text-muted-foreground">{t('request.raisedBy', { user: fsi(request.raisedBy), date: fsi(dayOf(request.raisedTime)) })}</span>
        </div>
        <Customer request={request} access={access} />
        {request.note && (
          <p className="break-words text-sm">
            <span className="text-xs text-muted-foreground">{t('request.note')}: </span>
            <bdi>{request.note}</bdi>
          </p>
        )}
        {request.oldNumber && (
          <p className="text-xs text-muted-foreground">
            {t('request.oldNumber')} <Ltr>{request.oldNumber}</Ltr>
          </p>
        )}
        {!mine && (
          <p className="text-xs text-muted-foreground" data-sr-read-only="">
            {t('request.readOnly')}
          </p>
        )}
      </section>

      <section className="flex min-w-0 flex-col gap-2" aria-label={t('request.lines')}>
        <h2 className="text-sm font-semibold">{t('request.lines')}</h2>
        <ul className="flex min-w-0 flex-col gap-2">
          {request.lines.map((l) => (
            <li key={l.lineId} className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded-lg border border-border p-2.5 text-sm" data-sr-line={l.lineId}>
              <span className="min-w-0 break-words">
                <LineItem line={l} />{' '}
                <span className="text-xs text-muted-foreground">{t('line.qty', { qty: fsi(String(l.qty)) })}</span>
              </span>
              <LineState line={l} request={request} />
              {confirmable.has(l.lineId) && <ConfirmArrival request={request} lineId={l.lineId} />}
            </li>
          ))}
        </ul>
      </section>

      {acts.answer && <AnswerForm request={request} />}
      {acts.handOver && <HandOverForm request={request} />}
      <Documents request={request} canAdd={mine && request.state !== 'Closed'} />
      {acts.cancel && <CancelForm request={request} />}
      <Events events={request.events} request={request} />
    </>
  )
}

/** After a door answers: the request as the server read it after the change, and the store's list read again. */
function useSettled(requestId: string) {
  const queryClient = useQueryClient()
  return (next: SrRequest) => {
    queryClient.setQueryData(SR_KEYS.one(requestId), next)
    void queryClient.invalidateQueries({ queryKey: [...SR_KEY, 'list'] })
  }
}

/**
 * BackOffice 4789: a line moved over from BusinessMonitor already shipped there has no delivery record to follow; the store
 * confirms its arrival once (the server refuses a second time, or a line that is not such a line, in its own words).
 */
function ConfirmArrival({ request, lineId }: { request: SrRequest; lineId: string }) {
  const { t } = useSr()
  const sending = useRef(false)
  const settled = useSettled(request.requestId)
  const send = useMutation({
    mutationFn: () => srApi.arrived(request.requestId, lineId),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('confirmArrival.sent'))
      settled(next)
    },
  })
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5" data-sr-confirm-arrival={lineId}>
      <p className="break-words text-xs text-muted-foreground">{t('confirmArrival.hint')}</p>
      {send.isError && <RefusalBanner error={send.error} titleKey="confirmArrival.refusedTitle" />}
      <div className="flex flex-wrap justify-end">
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={send.isPending}
          data-sr-confirm-arrival-send={lineId}
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <PackageCheck className="h-3.5 w-3.5" aria-hidden />}
          {t('confirmArrival.send')}
        </Button>
      </div>
    </div>
  )
}

function AnswerForm({ request }: { request: SrRequest }) {
  const { t } = useSr()
  const [note, setNote] = useState('')
  const sending = useRef(false)
  const settled = useSettled(request.requestId)
  const send = useMutation({
    mutationFn: () => srApi.answer(request.requestId, note.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('answer.sent'))
      setNote('')
      settled(next)
    },
  })
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-attention-border p-3" data-sr-answer="">
      <h2 className="text-sm font-semibold">{t('answer.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('answer.hint')}</p>
      <Field label={t('answer.note')} className="min-w-0">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-sr-answer-note="" />
      </Field>
      {/* Review R5: the answer reaches the insurance team as typed - the customer stays in their own fields. */}
      <p className="text-xs text-muted-foreground" data-sr-no-customer="answer">
        {t('noCustomerInText')}
      </p>
      {send.isError && <RefusalBanner error={send.error} titleKey="answer.refusedTitle" />}
      <div className="flex flex-wrap justify-end">
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={send.isPending}
          data-sr-answer-send=""
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {t('answer.send')}
        </Button>
      </div>
    </section>
  )
}

function HandOverForm({ request }: { request: SrRequest }) {
  const { t } = useSr()
  const [trx, setTrx] = useState('')
  const [lineId, setLineId] = useState('')
  const sending = useRef(false)
  const settled = useSettled(request.requestId)
  const lines = handOverLines(request)
  const block = handOverBlock(trx)
  const send = useMutation({
    mutationFn: () => srApi.handOver(request.requestId, { trxNumber: trx.trim(), lineId }),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('handOver.sent'))
      setTrx('')
      settled(next)
    },
  })
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sr-handover="">
      <h2 className="text-sm font-semibold">{t('handOver.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('handOver.hint')}</p>
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        <Field label={t('handOver.receipt')} className="min-w-0">
          <Input value={trx} onChange={(e) => setTrx(e.target.value)} maxLength={30} dir="ltr" inputMode="numeric" className="w-full max-w-xs" data-sr-handover-receipt="" />
        </Field>
        {lines.length > 1 && (
          <Field label={t('handOver.line')} className="min-w-0 max-w-full">
            <Select value={lineId} onChange={(e) => setLineId(e.target.value)} className="max-w-full" data-sr-handover-line="">
              <option value="">{t('handOver.allLines')}</option>
              {lines.map((l) => (
                <option key={l.lineId} value={l.lineId}>
                  {fsi(formatPair(l.item || String(l.lineNumber), l.description))}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      {send.isError && <RefusalBanner error={send.error} titleKey="handOver.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-sr-block={block}>
            {t(`handOver.block.${block}`)}
          </span>
        )}
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={block !== null || send.isPending}
          data-sr-handover-send=""
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <HandCoins className="h-3.5 w-3.5" aria-hidden />}
          {t('handOver.send')}
        </Button>
      </div>
    </section>
  )
}

function CancelForm({ request }: { request: SrRequest }) {
  const { t } = useSr()
  const [reason, setReason] = useState('')
  const sending = useRef(false)
  const settled = useSettled(request.requestId)
  const block = cancelBlock(reason)
  const send = useMutation({
    mutationFn: () => srApi.cancel(request.requestId, reason.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('cancel.sent'))
      setReason('')
      settled(next)
    },
  })
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sr-cancel="">
      <h2 className="text-sm font-semibold">{t('cancel.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('cancel.hint')}</p>
      <Field label={t('cancel.reason')} className="min-w-0">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-sr-cancel-reason="" />
      </Field>
      {send.isError && <RefusalBanner error={send.error} titleKey="cancel.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-sr-block={block}>
            {t(`cancel.block.${block}`)}
          </span>
        )}
        <Button
          variant="danger-outlined"
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={block !== null || send.isPending}
          data-sr-cancel-send=""
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Ban className="h-3.5 w-3.5" aria-hidden />}
          {t('cancel.send')}
        </Button>
      </div>
    </section>
  )
}

/** The request's documents (the attachment register, category `SPECIAL_REQUEST`): read with the category grant. */
function Documents({ request, canAdd }: { request: SrRequest; canAdd: boolean }) {
  const { t } = useSr()
  const permissions = usePermissions()
  const queryClient = useQueryClient()
  const target = useMemo(() => srAttachmentTarget(request.requestId), [request.requestId])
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
  if (!canReadAttachmentCategory(permissions, SR_ATTACHMENT_CATEGORY))
    return (
      <p className="text-xs text-muted-foreground" data-sr-documents-denied="">
        {t('documents.noGrant')}
      </p>
    )
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sr-documents="">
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

const KNOWN_EVENTS: readonly string[] = SR_EVENT_KINDS

/** What happened, oldest first: each event's words, its line, its note (free text) and who and when. */
function Events({ events, request }: { events: SrEvent[]; request: SrRequest }) {
  const { t } = useSr()
  const lineNo = (lineId: string) => request.lines.find((l) => l.lineId === lineId)?.lineNumber
  return (
    <section className="flex min-w-0 flex-col gap-2" data-sr-events="">
      <h2 className="text-sm font-semibold">{t('event.title')}</h2>
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('event.empty')}</p>
      ) : (
        <ol className="flex min-w-0 flex-col gap-1.5 border-s border-border ps-3">
          {events.map((e, i) => {
            const no = e.lineId ? lineNo(e.lineId) : undefined
            return (
              <li key={i} className="flex min-w-0 flex-col gap-0.5 text-sm" data-sr-event={e.kind}>
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{KNOWN_EVENTS.includes(e.kind) ? t(`event.${e.kind}`) : t('event.other')}</span>
                  {no !== undefined && <span className="text-xs text-muted-foreground">{t('event.line', { line: fsi(String(no)) })}</span>}
                  <span className="text-xs text-muted-foreground">
                    <Ltr>{e.time.replace('T', ' ').slice(0, 16)}</Ltr>
                  </span>
                  {e.by && <span className="text-xs text-muted-foreground">{t('event.by', { user: fsi(e.by) })}</span>}
                </span>
                {e.note && (
                  <span className="break-words text-xs">
                    <bdi>{e.note}</bdi>
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

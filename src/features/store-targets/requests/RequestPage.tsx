import { useEffect, useMemo, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Loader2, Send } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import AttachmentsPanel from '@/core/attachments/AttachmentsPanel'
import { READ_ON_EVERY_OPENING, rereadAttachments } from '@/core/attachments/api'
import { canReadAttachmentCategory } from '@/core/attachments/access'
import type { AttachmentsPanelWords } from '@/core/attachments/panel-words'
import { useAttachmentUploads } from '@/core/attachments/upload-store'
import { ST_ATTACHMENT_CATEGORY, ST_FINAL_STATES, ST_REFUSALS, type StAccess, type StRequest } from '@/core/models/store-targets'
import { usePermissions } from '@/core/permissions'
import { canOpenStoreTargetRequests } from '@/core/store-targets/access'
import { dayOf, offeredActions } from '@/core/store-targets/requests'
import { stRequestsHref } from '@/core/store-targets/routes'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import ScreenGate from '@/core/ui/ScreenGate'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { ST_KEYS, stApi, stAttachmentTarget } from './api'
import {
  AnswerForm,
  ClosingNote,
  DecisionForm,
  NS,
  RefusalBanner,
  RequestFacts,
  Spinner,
  StateBadge,
  StFrame,
  Steps,
  useAccessGate,
  useSettled,
  useSt,
  WhereItStands,
} from './parts'

/**
 * Store targets — one change request (oms 1064, BackOffice 4978): its facts, where it stands and who has it, its steps with
 * who and when, how it ended (the refusal's note, shown to the store), its files, and what the reader may do: send their
 * store's draft, decide the step owed to them, or (the target owner) answer it. Read fresh on every opening. Every door
 * checks again.
 */
export default function RequestPage() {
  const { t } = useSt()
  return (
    <StFrame>
      <ScreenGate can={canOpenStoreTargetRequests} ns={NS} t={(k) => t(k)} title={t('request.title')} subtitle={t('request.subtitle')}>
        <Body />
      </ScreenGate>
    </StFrame>
  )
}

function Body() {
  const { t, lang } = useSt()
  const { requestId = '' } = useParams()
  const { gate, access } = useAccessGate()
  const request = useQuery({ queryKey: ST_KEYS.one(requestId), queryFn: () => stApi.get(requestId), retry: false, enabled: !!access })
  const back = (
    <Link to={stRequestsHref(lang)} className="inline-flex items-center gap-1 text-sm text-primary hover:underline" data-st-back="">
      <ArrowLeft className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
      {t('request.back')}
    </Link>
  )
  if (gate || !access) return gate
  if (request.isError)
    return (
      <div className="flex flex-col gap-3">
        {back}
        <ErrorBanner
          className="p-2.5"
          title={t('failedTitle')}
          message={apiErrorCode(request.error) === ST_REFUSALS.notFound ? t('request.notFound') : apiErrorMessage(request.error, t('failed'))}
        />
      </div>
    )
  if (!request.data) return <Spinner />
  return (
    <div className="flex min-w-0 flex-col gap-3" data-st-request-page={request.data.requestId}>
      {back}
      <RequestView request={request.data} access={access} />
    </div>
  )
}

function RequestView({ request, access }: { request: StRequest; access: StAccess }) {
  const { t } = useSt()
  const acts = offeredActions(request, access)
  return (
    <>
      <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-st-header="">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StateBadge state={request.state} />
          <span className="text-xs text-muted-foreground">{t('list.raised', { date: fsi(dayOf(request.raisedTime)), user: fsi(request.raisedBy) })}</span>
        </div>
        <RequestFacts request={request} />
        <WhereItStands request={request} />
      </section>
      <ClosingNote request={request} />
      {acts.submit && <SubmitDraft request={request} />}
      {acts.decide && <DecisionForm request={request} />}
      {acts.answer && <AnswerForm request={request} />}
      <Steps request={request} />
      <Files request={request} canAdd={!ST_FINAL_STATES.includes(request.state) && (access.stores.includes(request.store) || access.canAnswer)} />
    </>
  )
}

/**
 * The store's draft, sent to the chain. A reason that needs a file and a draft without one: the page says so, in words, and
 * holds the send until a file is stored (the server refuses it again, STT-305).
 */
function SubmitDraft({ request }: { request: StRequest }) {
  const { t } = useSt()
  const settled = useSettled()
  const sending = useRef(false)
  const needsFile = request.reasonNeedsFile && request.files === 0
  const send = useMutation({
    mutationFn: () => stApi.submit(request.requestId),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t('ask.sent'))
      settled(next)
    },
  })
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-attention-border p-3" data-st-submit="">
      <h2 className="text-sm font-semibold">{t('submit.title')}</h2>
      <p className="text-xs text-muted-foreground">{t('submit.hint')}</p>
      {needsFile && (
        <p className="text-sm text-danger-800" data-st-block="file">
          {t('ask.block.file')}
        </p>
      )}
      {send.isError && <RefusalBanner error={send.error} titleKey="submit.refusedTitle" />}
      <div className="flex flex-wrap justify-end">
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={needsFile || send.isPending}
          data-st-submit-send=""
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {t('submit.send')}
        </Button>
      </div>
    </section>
  )
}

/** The request's files (the attachment register, category `STORE_TARGET_REQ`): read with the category grant. */
function Files({ request, canAdd }: { request: StRequest; canAdd: boolean }) {
  const { t } = useSt()
  const permissions = usePermissions()
  const queryClient = useQueryClient()
  const target = useMemo(() => stAttachmentTarget(request.requestId), [request.requestId])
  const clearSettled = useAttachmentUploads((s) => s.clearSettled)
  useEffect(() => () => clearSettled({ ownerKind: target.ownerKind, ownerKey: target.ownerKey }), [clearSettled, target])
  const words = useMemo<AttachmentsPanelWords>(
    () => ({
      loading: t('files.loading'),
      empty: t('files.empty'),
      listRefused: t('files.listRefused'),
      listFailed: t('files.listFailed'),
      sourceColumn: t('files.source'),
      previewRegion: t('files.previewRegion'),
      noSelection: t('files.noSelection'),
      previewLoading: t('files.previewLoading'),
      previewAlt: (fileName) => t('files.previewAlt', { fileName: fsi(fileName) }),
      previewFailed: t('files.previewFailed'),
      addRegion: t('files.addRegion'),
      addButton: t('files.addButton'),
      addFailed: t('files.addFailed'),
      addCaptionLabel: t('files.captionLabel'),
      addCaptionHint: t('files.captionHint'),
      withdrawTitle: t('files.withdrawTitle'),
      withdrawFinal: t('files.withdrawFinal'),
      withdrawNoteRequired: t('files.withdrawNoteRequired'),
      withdrawConfirm: t('files.withdrawConfirm'),
      withdrawFailed: t('files.withdrawFailed'),
      withdrawGone: (fileName) => t('files.withdrawGone', { fileName: fsi(fileName) }),
      withdrawForbidden: t('files.withdrawForbidden'),
    }),
    [t],
  )
  if (!canReadAttachmentCategory(permissions, ST_ATTACHMENT_CATEGORY))
    return (
      <p className="text-xs text-muted-foreground" data-st-files-denied="">
        {t('files.noGrant')}
      </p>
    )
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-st-files="">
      <h2 className="text-sm font-semibold">{t('files.title')}</h2>
      <AttachmentsPanel
        key={request.requestId}
        target={target}
        freshness={READ_ON_EVERY_OPENING}
        captioned
        reasons={[]}
        words={words}
        addOffered={canAdd}
        withdrawOffered={false}
        onChanged={() => {
          void rereadAttachments(queryClient, target)
          // The request's file count decides its send: read it again.
          void queryClient.invalidateQueries({ queryKey: ST_KEYS.one(request.requestId) })
        }}
      />
    </section>
  )
}

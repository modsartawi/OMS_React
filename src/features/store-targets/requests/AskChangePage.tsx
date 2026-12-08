import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { FileUp, Loader2, Send } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { canReadAttachmentCategory } from '@/core/attachments/access'
import { ATTACHMENT_ACCEPT, attachmentFileRefusal } from '@/core/attachments/upload'
import { ST_ATTACHMENT_CATEGORY, ST_NOTE_MAX, type StAccess, type StReason, type StRequest } from '@/core/models/store-targets'
import { usePermissions } from '@/core/permissions'
import { canRaiseStoreTargetRequests } from '@/core/store-targets/access'
import { askBlock, askBody, emptyAsk, monthOf, monthsOffered, periodOfMonth, reasonName, type AskForm } from '@/core/store-targets/requests'
import { stRequestHref, stRequestsHref } from '@/core/store-targets/routes'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { buttonClass } from '@/core/ui/control-classes'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { ST_KEY, ST_KEYS, stApi } from './api'
import { NS, RefusalBanner, Spinner, StFrame, useAccessGate, useSt } from './parts'

/**
 * Store targets — ask for a change (oms 1064, BackOffice 4978): the store (one of the reader's, never the session's), the
 * month, the period inside it, the reason (from the target owner's list; one that needs a file says so, and the request
 * cannot go without one), a note and the files. Sent in three doors: the draft is raised, its files filed on it, then it is
 * submitted to the chain. Should a file or the submit be refused, the draft stays and its page offers to finish it.
 * Behind `StoreTargetRequests:01`.
 */
export default function AskChangePage() {
  const { t } = useSt()
  return (
    <StFrame>
      <ScreenGate can={canRaiseStoreTargetRequests} ns={NS} t={(k) => t(k)} title={t('ask.title')} subtitle={t('ask.subtitle')}>
        <Body />
      </ScreenGate>
    </StFrame>
  )
}

function Body() {
  const { t } = useSt()
  const { gate, access } = useAccessGate()
  const reasons = useQuery({ queryKey: ST_KEYS.reasons(false), queryFn: () => stApi.reasons(false), retry: false, enabled: !!access })
  if (gate || !access) return gate
  if (access.stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-st-no-store="">
        {t('list.noStore')}
      </p>
    )
  if (reasons.isError) return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(reasons.error, t('failed'))} />
  if (!reasons.data) return <Spinner />
  return <AskFormView access={access} reasons={reasons.data} />
}

/** The draft, then each file, then the submit. A refusal after the draft is kept with the draft, to finish on its page. */
async function ask(form: AskForm, files: File[]): Promise<{ request: StRequest; failed: unknown }> {
  const draft = await stApi.raise(askBody(form))
  try {
    for (const file of files) await stApi.file(draft.requestId, file)
    return { request: await stApi.submit(draft.requestId), failed: null }
  } catch (failed) {
    return { request: draft, failed }
  }
}

function AskFormView({ access, reasons }: { access: StAccess; reasons: StReason[] }) {
  const { t, lang } = useSt()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const months = monthsOffered(new Date())
  const [form, setForm] = useState<AskForm>(() => emptyAsk(access.stores.length === 1 ? access.stores[0] : '', monthOf(new Date())))
  const [files, setFiles] = useState<File[]>([])
  const fileInput = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  // Files go to the attachment register: without the File Server or the category grant none can be filed, so none is offered.
  const canFile = canReadAttachmentCategory(usePermissions(), ST_ATTACHMENT_CATEGORY)
  const admitted = canFile ? files.filter((f) => attachmentFileRefusal(f) === null) : []
  const block = askBlock(form, reasons, admitted.length, canFile)
  const reason = reasons.find((r) => r.code === form.reason)
  const set = (patch: Partial<AskForm>) => setForm((f) => ({ ...f, ...patch }))

  const send = useMutation({
    mutationFn: () => ask(form, admitted),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: ({ request, failed }) => {
      if (failed) notify.error(t('ask.keptAsDraft'), apiErrorMessage(failed, t('failed')))
      else notify.success(t('ask.sent'))
      queryClient.setQueryData(ST_KEYS.one(request.requestId), request)
      void queryClient.invalidateQueries({ queryKey: [...ST_KEY, 'list'] })
      void navigate(stRequestHref(request.requestId, lang))
    },
  })

  return (
    <div className="flex min-w-0 flex-col gap-3" data-st-ask-form="">
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        {access.stores.length > 1 ? (
          <Field label={t('ask.store')} className="min-w-0 max-w-full">
            <Select value={form.store} onChange={(e) => set({ store: e.target.value })} className="max-w-full" data-st-ask-store="">
              <option value="">{t('ask.pickStore')}</option>
              {access.stores.map((s) => (
                <option key={s} value={s}>
                  {fsi(s)}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <p className="text-sm">
            <span className="text-xs text-muted-foreground">{t('ask.store')} </span>
            <Ltr>{access.stores[0]}</Ltr>
          </p>
        )}
        <Field label={t('ask.month')} className="min-w-0">
          <Select value={form.month} onChange={(e) => set({ month: e.target.value, ...periodOfMonth(e.target.value) })} data-st-ask-month="">
            {months.map((m) => (
              <option key={m} value={m}>
                {fsi(m)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('ask.from')} className="min-w-0">
          <Input type="date" dir="ltr" value={form.from} min={periodOfMonth(form.month).from} max={periodOfMonth(form.month).to} onChange={(e) => set({ from: e.target.value })} data-st-ask-from="" />
        </Field>
        <Field label={t('ask.to')} className="min-w-0">
          <Input type="date" dir="ltr" value={form.to} min={periodOfMonth(form.month).from} max={periodOfMonth(form.month).to} onChange={(e) => set({ to: e.target.value })} data-st-ask-to="" />
        </Field>
      </div>
      <Field label={t('ask.reason')} hint={reason?.needsFile ? t('ask.reasonNeedsFile') : undefined} className="min-w-0 max-w-full">
        <Select value={form.reason} onChange={(e) => set({ reason: e.target.value })} className="max-w-full" data-st-ask-reason="">
          <option value="">{t('ask.pickReason')}</option>
          {reasons
            .filter((r) => r.active)
            .map((r) => (
              <option key={r.code} value={r.code}>
                {r.needsFile ? t('ask.reasonWithFile', { name: fsi(reasonName(r, lang)) }) : fsi(reasonName(r, lang))}
              </option>
            ))}
        </Select>
      </Field>
      <Field label={t('ask.note')} className="min-w-0">
        <Textarea value={form.note} onChange={(e) => set({ note: e.target.value })} rows={3} maxLength={ST_NOTE_MAX} dir="auto" className="w-full" data-st-ask-note="" />
      </Field>

      {!canFile && (
        <p className="text-xs text-muted-foreground" data-st-ask-no-files="">
          {t('ask.noFiles')}
        </p>
      )}
      {canFile && (
        <section className="flex min-w-0 flex-col gap-2" aria-label={t('ask.files')}>
          <span className="text-xs font-medium text-muted-foreground">{t('ask.files')}</span>
          <p className="text-xs text-muted-foreground">{t('ask.filesHint')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => fileInput.current?.click()} data-st-ask-pick="">
              <FileUp className="h-3.5 w-3.5" aria-hidden />
              {t('ask.pickFiles')}
            </Button>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ATTACHMENT_ACCEPT}
              tabIndex={-1}
              aria-hidden
              className="sr-only"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? [])
                e.target.value = ''
                if (picked.length) setFiles((f) => [...f, ...picked])
              }}
            />
          </div>
          {files.length > 0 && (
            <ul className="flex min-w-0 flex-col gap-1 text-xs">
              {files.map((f, i) => {
                const refused = attachmentFileRefusal(f)
                return (
                  <li key={`${f.name}-${i}`} className="flex min-w-0 flex-wrap items-center gap-2" data-st-ask-file={refused ?? 'ok'}>
                    <bdi className="break-all">{f.name}</bdi>
                    {refused && <span className="text-danger-800">{t(`ask.fileRefused.${refused}`)}</span>}
                    <Button variant="ghost" onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}>
                      {t('ask.removeFile')}
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {send.isError && <RefusalBanner error={send.error} titleKey="ask.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block !== null && (
          <span className={'text-xs ' + (block === 'file' || block === 'fileNotPossible' ? 'text-danger-800' : 'text-muted-foreground')} data-st-block={block}>
            {t(`ask.block.${block}`)}
          </span>
        )}
        <Link to={stRequestsHref(lang)} className={buttonClass('secondary')}>
          {t('ask.cancel')}
        </Link>
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={block !== null || send.isPending}
          data-st-ask-send=""
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {t('ask.send')}
        </Button>
      </div>
    </div>
  )
}

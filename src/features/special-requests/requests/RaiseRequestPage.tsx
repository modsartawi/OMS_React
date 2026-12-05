import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { FileUp, Loader2, Plus, Search, Send, X } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { rereadAttachments } from '@/core/attachments/api'
import { ATTACHMENT_ACCEPT, attachmentFileRefusal } from '@/core/attachments/upload'
import { useAttachmentUploads } from '@/core/attachments/upload-store'
import { SR_KINDS, type SrAccess, type SrItemHit } from '@/core/models/special-requests'
import { canRaiseSpecialRequests } from '@/core/special-requests/access'
import { srRequestHref, srStoreHref } from '@/core/special-requests/routes'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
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
import { SR_KEY, SR_KEYS, srApi, srAttachmentTarget } from './api'
import {
  emptyForm,
  ITEM_QUERY_MIN,
  ITEM_TEXT_MAX,
  LINES_MAX,
  MOBILE_MAX,
  NAME_MAX,
  NOTE_MAX,
  raiseBlock,
  raiseBody,
  type RaiseForm,
  type RaiseFormLine,
} from './form'
import { NS, RefusalBanner, SrFrame, SrOff, useSr, useSrAccess } from './parts'

/**
 * Special requests — raise one (oms 1047, BackOffice 4781): the store (one of the reader's, never the session's), cash or
 * insurance, the customer's name and mobile, the items (found in the item master, or described when it is not there) with
 * their quantities, a note, and the documents. The documents are filed on the request once it is raised (the attachment
 * register keys them by its id), and their progress shows on the request's page, where it opens. Behind
 * `SpecialRequests:01`.
 */
export default function RaiseRequestPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate can={canRaiseSpecialRequests} ns={NS} t={(k) => t(k)} title={t('raise.title')} subtitle={t('raise.subtitle')}>
        <RaiseBody />
      </ScreenGate>
    </SrFrame>
  )
}

function RaiseBody() {
  const { t } = useSr()
  const { access, off } = useSrAccess()
  if (off) return <SrOff />
  if (access.isError) return <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(access.error, t('failed'))} />
  if (!access.data) return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />
  if (access.data.stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-sr-no-store="">
        {t('store.noStore')}
      </p>
    )
  return <RaiseFormView access={access.data} />
}

let lineKey = 0
const nextKey = () => `l${++lineKey}`

function RaiseFormView({ access }: { access: SrAccess }) {
  const { t, lang } = useSr()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<RaiseForm>(() => emptyForm(access.stores.length === 1 ? access.stores[0] : ''))
  const [files, setFiles] = useState<File[]>([])
  const fileInput = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  const block = raiseBlock(form)
  const set = (patch: Partial<RaiseForm>) => setForm((f) => ({ ...f, ...patch }))
  const setLine = (key: string, patch: Partial<RaiseFormLine>) => setForm((f) => ({ ...f, lines: f.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) }))
  const addLine = (line: Omit<RaiseFormLine, 'key' | 'qty'>) =>
    setForm((f) => (f.lines.length >= LINES_MAX ? f : { ...f, lines: [...f.lines, { ...line, key: nextKey(), qty: '1' }] }))

  const send = useMutation({
    mutationFn: () => srApi.raise(raiseBody(form)),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (raised) => {
      notify.success(t('raise.sent'))
      // The documents go to the attachment register under the new request (one request each, retried from its page).
      const target = srAttachmentTarget(raised.requestId)
      const admitted = files.filter((f) => attachmentFileRefusal(f) === null)
      if (admitted.length > 0) useAttachmentUploads.getState().add(target, admitted, () => void rereadAttachments(queryClient, target))
      queryClient.setQueryData(SR_KEYS.one(raised.requestId), raised)
      void queryClient.invalidateQueries({ queryKey: [...SR_KEY, 'list'] })
      void navigate(srRequestHref(raised.requestId, lang))
    },
  })

  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-raise-form="">
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        {access.stores.length > 1 && (
          <Field label={t('raise.store')} className="min-w-0 max-w-full">
            <Select value={form.store} onChange={(e) => set({ store: e.target.value })} className="max-w-full" data-sr-raise-store="">
              <option value="">{t('raise.pickStore')}</option>
              {access.stores.map((s) => (
                <option key={s} value={s}>
                  {fsi(s)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {access.stores.length === 1 && (
          <p className="text-sm">
            <span className="text-xs text-muted-foreground">{t('raise.store')}: </span>
            <Ltr>{access.stores[0]}</Ltr>
          </p>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">{t('raise.kind')}</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('raise.kind')}>
            {SR_KINDS.map((k) => (
              <Chip key={k} on={form.kind === k} onClick={() => set({ kind: k })} data-sr-raise-kind={k}>
                {t(`kind.${k}`)}
              </Chip>
            ))}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        <Field label={t('raise.customerName')} className="min-w-0 flex-1 basis-56">
          <Input value={form.customerName} onChange={(e) => set({ customerName: e.target.value })} maxLength={NAME_MAX} className="w-full" data-sr-raise-name="" />
        </Field>
        <Field label={t('raise.customerMobile')} hint={t('raise.mobileHint')} className="min-w-0 flex-1 basis-56">
          <Input
            value={form.customerMobile}
            onChange={(e) => set({ customerMobile: e.target.value })}
            maxLength={MOBILE_MAX}
            dir="ltr"
            inputMode="tel"
            className="w-full"
            data-sr-raise-mobile=""
          />
        </Field>
      </div>

      <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" aria-label={t('raise.items')}>
        <h2 className="text-sm font-semibold">{t('raise.items')}</h2>
        {form.lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('raise.noLines')}</p>
        ) : (
          <ul className="flex min-w-0 flex-col gap-2">
            {form.lines.map((l) => (
              <li key={l.key} className="flex min-w-0 flex-wrap items-end gap-2 border-b border-border/60 pb-2" data-sr-raise-line={l.item || 'described'}>
                <span className="min-w-0 flex-1 basis-48 break-words text-sm">
                  {l.item ? (
                    <>
                      <Ltr>{l.item}</Ltr> <bdi>{l.description}</bdi>
                    </>
                  ) : (
                    <bdi>{l.text}</bdi>
                  )}
                </span>
                <Field label={t('raise.qty')} className="min-w-0">
                  <Input value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} inputMode="numeric" maxLength={6} dir="ltr" className="w-20" />
                </Field>
                <Button variant="ghost" onClick={() => setForm((f) => ({ ...f, lines: f.lines.filter((x) => x.key !== l.key) }))} aria-label={t('raise.remove')}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                  {t('raise.remove')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <ItemSearch onPick={(hit) => addLine({ item: hit.materialNumber, description: hit.description, text: '' })} taken={form.lines.map((l) => l.item)} />
        <Described onAdd={(text) => addLine({ item: '', description: '', text })} />
      </section>

      <Field label={t('raise.note')} hint={t('raise.noteHint')} className="min-w-0">
        <Textarea value={form.note} onChange={(e) => set({ note: e.target.value })} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-sr-raise-note="" />
      </Field>
      {/* Review R5: a note reaches every reader as typed (never masked) - the customer stays in their own fields. */}
      <p className="text-xs text-muted-foreground" data-sr-no-customer="raise">
        {t('noCustomerInText')}
      </p>

      <section className="flex min-w-0 flex-col gap-2" aria-label={t('raise.documents')}>
        <span className="text-xs font-medium text-muted-foreground">{t('raise.documents')}</span>
        <p className="text-xs text-muted-foreground">{t('raise.documentsHint')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => fileInput.current?.click()} data-sr-raise-files="">
            <FileUp className="h-3.5 w-3.5" aria-hidden />
            {t('raise.pickFiles')}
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
                <li key={`${f.name}-${i}`} className="flex min-w-0 flex-wrap items-center gap-2" data-sr-raise-file={refused ?? 'ok'}>
                  <bdi className="break-all">{f.name}</bdi>
                  {refused && <span className="text-danger-800">{t(`raise.fileRefused.${refused}`)}</span>}
                  <Button variant="ghost" onClick={() => setFiles((all) => all.filter((_, j) => j !== i))}>
                    {t('raise.removeFile')}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {send.isError && <RefusalBanner error={send.error} titleKey="raise.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block !== null && (
          <span className="text-xs text-muted-foreground" data-sr-block={block}>
            {t(`raise.block.${block}`)}
          </span>
        )}
        <Link to={srStoreHref(lang)} className={buttonClass('secondary')}>
          {t('raise.cancel')}
        </Link>
        <Button
          onClick={() => {
            if (sending.current) return
            sending.current = true
            send.mutate()
          }}
          disabled={block !== null || send.isPending}
          data-sr-raise-send=""
        >
          {send.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />}
          {t('raise.send')}
        </Button>
      </div>
    </div>
  )
}

/** Find an item in the master (`SpecialRequests/Items`: number, barcode or words), and add it. */
function ItemSearch({ onPick, taken }: { onPick: (hit: SrItemHit) => void; taken: string[] }) {
  const { t } = useSr()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const found = useQuery({ queryKey: SR_KEYS.items(q), queryFn: () => srApi.items(q), enabled: q.length >= ITEM_QUERY_MIN, retry: false })
  const search = () => setQ(text.trim())
  return (
    <div className="flex min-w-0 flex-col gap-2" data-sr-item-search="">
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <Field label={t('raise.search')} hint={t('raise.searchHint')} className="min-w-0 flex-1 basis-56">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') search()
            }}
            dir="auto"
            className="w-full"
            data-sr-item-q=""
          />
        </Field>
        <Button variant="secondary" onClick={search} disabled={text.trim().length < ITEM_QUERY_MIN} data-sr-item-go="">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('raise.searchButton')}
        </Button>
      </div>
      {found.isFetching && <span className="text-xs text-muted-foreground">{t('raise.searching')}</span>}
      {found.isError && <ErrorBanner className="p-2.5" message={apiErrorMessage(found.error, t('failed'))} />}
      {found.data && found.data.rows.length === 0 && <p className="text-xs text-muted-foreground">{t('raise.noHit')}</p>}
      {found.data && found.data.rows.length > 0 && (
        <ul className="flex min-w-0 flex-col divide-y divide-border/60 rounded-md border border-border text-sm" data-sr-item-hits="">
          {found.data.rows.map((hit) => (
            <li key={hit.materialNumber} className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-2.5 py-1.5">
              <span className="min-w-0 break-words">
                <Ltr>{hit.materialNumber}</Ltr> <bdi>{hit.description}</bdi>
                {hit.blocked && <span className="ms-2 text-xs text-danger-800">{t('raise.blocked')}</span>}
              </span>
              <Button variant="outlined" onClick={() => onPick(hit)} disabled={taken.includes(hit.materialNumber)} data-sr-item-add={hit.materialNumber}>
                <Plus className="h-3.5 w-3.5" aria-hidden />
                {t('raise.add')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {found.data?.limited && <p className="text-xs text-muted-foreground">{t('raise.limited')}</p>}
    </div>
  )
}

/** A product not in the item master, in the store's words: purchasing finds it. */
function Described({ onAdd }: { onAdd: (text: string) => void }) {
  const { t } = useSr()
  const [text, setText] = useState('')
  return (
    <div className="flex min-w-0 flex-wrap items-end gap-2">
      <Field label={t('raise.describe')} className="min-w-0 flex-1 basis-56">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={ITEM_TEXT_MAX} dir="auto" className="w-full" data-sr-describe="" />
      </Field>
      <Button
        variant="outlined"
        onClick={() => {
          onAdd(text.trim())
          setText('')
        }}
        disabled={text.trim() === ''}
        data-sr-describe-add=""
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        {t('raise.describeButton')}
      </Button>
    </div>
  )
}

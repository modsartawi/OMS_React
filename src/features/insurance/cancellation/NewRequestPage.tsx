import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { FileUp, Search, Send } from 'lucide-react'
import { rereadAttachments } from '@/core/attachments/api'
import { ATTACHMENT_ACCEPT, attachmentFileRefusal } from '@/core/attachments/upload'
import { useAttachmentUploads } from '@/core/attachments/upload-store'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { buttonClass } from '@/core/ui/control-classes'
import { fsi } from '@/core/util/bidi'
import { canRaiseCancellation } from './access'
import { IC_KEY, IC_KEYS, icApi, icAttachmentTarget } from './api'
import { Amounts, Day, Failed, IcFrame, IcOff, Loading, NS, Payer, Refusal, useIc, useIcAccess } from './parts'
import { icRequestHref, icStoreHref } from './paths'
import { invoiceSearchBlock, NOTE_MAX, raiseBlock, raiseBody, reasonLabel, type InvoiceSearchBy } from './rules'
import type { IcAccess, IcInvoice } from './wire'

/**
 * Insurance invoice cancellation — a new request (oms 1060, BackOffice 4961 / 4963): one of the reader's stores (never the
 * session's), an insurance invoice of it found by its number or by its day (its payer and amounts shown; one already waiting
 * is said and cannot be picked), a reason of the server's list in the page language, a note (needed for OTHER), and files.
 * The files are filed on the request once it is raised (the attachment register keys them by its id) and their progress
 * shows on the request's page, where it opens. Behind `InsuranceCancellation:01`.
 */
export default function NewRequestPage() {
  const { t } = useIc()
  return (
    <IcFrame>
      <ScreenGate can={canRaiseCancellation} ns={NS} t={(k) => t(k)} title={t('raise.title')} subtitle={t('raise.subtitle')}>
        <NewRequest />
      </ScreenGate>
    </IcFrame>
  )
}

function NewRequest() {
  const { t } = useIc()
  const { access, off } = useIcAccess()
  if (off) return <IcOff />
  if (access.isError) return <Failed error={access.error} />
  if (!access.data) return <Loading />
  if (access.data.stores.length === 0)
    return (
      <p className="rounded-md border border-border p-2.5 text-sm" data-ic-no-store="">
        {t('store.noStore')}
      </p>
    )
  return <RaiseForm access={access.data} />
}

function RaiseForm({ access }: { access: IcAccess }) {
  const { t, lang } = useIc()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [store, setStore] = useState(access.stores.length === 1 ? access.stores[0] : '')
  const [invoice, setInvoice] = useState<IcInvoice | null>(null)
  const [reasonCode, setReasonCode] = useState('')
  const [note, setNote] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const fileInput = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  const reasons = useQuery({ queryKey: IC_KEYS.reasons('REQUEST'), queryFn: () => icApi.reasons('REQUEST'), retry: false, staleTime: 3_600_000 })
  const list = reasons.data ?? []
  const picked = list.find((r) => r.code === reasonCode)
  const block = raiseBlock({ invoice, reasonCode, note }, list)

  const send = useMutation({
    mutationFn: () => icApi.raise(raiseBody(invoice as IcInvoice, reasonCode, note)),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (raised) => {
      notify.success(t('raise.sent'))
      const target = icAttachmentTarget(raised.requestId)
      const admitted = files.filter((f) => attachmentFileRefusal(f) === null)
      if (admitted.length > 0) useAttachmentUploads.getState().add(target, admitted, () => void rereadAttachments(queryClient, target))
      queryClient.setQueryData(IC_KEYS.one(raised.requestId), raised)
      void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'list'] })
      void queryClient.invalidateQueries({ queryKey: [...IC_KEY, 'invoices'] })
      void navigate(icRequestHref(raised.requestId, lang))
    },
  })

  return (
    <div className="flex min-w-0 flex-col gap-3" data-ic-raise-form="">
      {access.stores.length > 1 ? (
        <Field label={t('raise.store')} className="min-w-0 max-w-full">
          <Select
            value={store}
            onChange={(e) => {
              setStore(e.target.value)
              setInvoice(null)
            }}
            className="max-w-full"
            data-ic-raise-store=""
          >
            <option value="">{t('raise.pickStore')}</option>
            {access.stores.map((s) => (
              <option key={s} value={s}>
                {fsi(s)}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <p className="text-sm">
          <span className="text-xs text-muted-foreground">{t('raise.store')}: </span>
          <Ltr>{store}</Ltr>
        </p>
      )}

      {/* Keyed by the store: another store's search never shows (or is picked) under this one. */}
      <InvoicePicker key={store} store={store} picked={invoice} onPick={setInvoice} />

      <div className="flex min-w-0 flex-wrap items-start gap-3">
        <Field label={t('raise.reason')} className="min-w-0 max-w-full">
          <Select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)} className="max-w-full" data-ic-raise-reason="">
            <option value="">{t('raise.pickReason')}</option>
            {list.map((r) => (
              <option key={r.code} value={r.code}>
                {fsi(reasonLabel(r, lang))}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={picked?.needsNote ? t('raise.noteRequired') : t('raise.noteOptional')} className="min-w-0 flex-1 basis-56">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-ic-raise-note="" />
        </Field>
      </div>
      {reasons.isError && <Failed error={reasons.error} />}

      <section className="flex min-w-0 flex-col gap-2" aria-label={t('raise.files')}>
        <span className="text-xs font-medium text-muted-foreground">{t('raise.files')}</span>
        <p className="text-xs text-muted-foreground">{t('raise.filesHint')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => fileInput.current?.click()} data-ic-files="">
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
              const chosen = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (chosen.length) setFiles((f) => [...f, ...chosen])
            }}
          />
        </div>
        {files.length > 0 && (
          <ul className="flex min-w-0 flex-col gap-1 text-xs">
            {files.map((f, i) => {
              const refused = attachmentFileRefusal(f)
              return (
                <li key={`${f.name}-${i}`} className="flex min-w-0 flex-wrap items-center gap-2" data-ic-file={refused ?? 'ok'}>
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

      {send.isError && <Refusal error={send.error} titleKey="raise.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block !== null && (
          <span className="text-xs text-muted-foreground" data-ic-block={block}>
            {t(`raise.block.${block}`)}
          </span>
        )}
        <Link to={icStoreHref(lang)} className={buttonClass('secondary')}>
          {t('raise.cancel')}
        </Link>
        <Button
          onClick={() => {
            if (sending.current || block) return
            sending.current = true
            send.mutate()
          }}
          disabled={block !== null || send.isPending}
          data-ic-raise-send=""
        >
          <Send className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
          {t('raise.send')}
        </Button>
      </div>
    </div>
  )
}

/** Find the invoice: by its number, or every insurance invoice of one day; pick one. */
function InvoicePicker({ store, picked, onPick }: { store: string; picked: IcInvoice | null; onPick: (i: IcInvoice | null) => void }) {
  const { t } = useIc()
  const [by, setBy] = useState<InvoiceSearchBy>('number')
  const [number, setNumber] = useState('')
  const [day, setDay] = useState('')
  const [query, setQuery] = useState<{ store: string; number?: string; day?: string } | null>(null)
  const block = store ? invoiceSearchBlock(by, number, day) : 'store'
  const found = useQuery({
    queryKey: IC_KEYS.invoices(query ?? { store: '' }),
    queryFn: () => icApi.invoices(query as { store: string }),
    enabled: query !== null,
    retry: false,
  })
  const search = () => {
    if (block) return
    onPick(null)
    setQuery(by === 'number' ? { store, number: number.trim() } : { store, day })
  }
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" aria-label={t('raise.invoice')} data-ic-invoice-picker="">
      <h2 className="text-sm font-semibold">{t('raise.invoice')}</h2>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('raise.searchBy')}>
        {(['number', 'day'] as const).map((k) => (
          <Chip key={k} on={by === k} onClick={() => setBy(k)} data-ic-search-by={k}>
            {t(`raise.by.${k}`)}
          </Chip>
        ))}
      </div>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        {by === 'number' ? (
          <Field label={t('raise.number')} className="min-w-0 flex-1 basis-56">
            <Input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') search()
              }}
              dir="ltr"
              maxLength={30}
              className="w-full"
              data-ic-number=""
            />
          </Field>
        ) : (
          <Field label={t('raise.day')} className="min-w-0">
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} dir="ltr" data-ic-day="" />
          </Field>
        )}
        <Button variant="secondary" onClick={search} disabled={block !== null} data-ic-search="">
          <Search className="h-3.5 w-3.5" aria-hidden />
          {t('raise.find')}
        </Button>
      </div>
      {found.isFetching && <span className="text-xs text-muted-foreground">{t('raise.searching')}</span>}
      {found.isError && <Failed error={found.error} />}
      {found.data && found.data.length === 0 && (
        <p className="text-xs text-muted-foreground" data-ic-no-invoice="">
          {t('raise.noInvoice')}
        </p>
      )}
      {found.data && found.data.length > 0 && (
        <ul className="flex min-w-0 flex-col gap-1.5" data-ic-invoices="">
          {found.data.map((i) => {
            const on = picked?.trxNumber === i.trxNumber && picked.store === i.store
            return (
              <li
                key={`${i.store}-${i.trxNumber}`}
                className={'flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border p-2 ' + (on ? 'border-primary' : 'border-border')}
                data-ic-invoice={i.trxNumber}
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm">
                    <Ltr>{i.trxNumber}</Ltr>
                    <span className="text-xs text-muted-foreground">
                      <Day stamp={i.day} />
                    </span>
                    <Payer code={i.payerCode} name={i.payerName} />
                  </span>
                  <Amounts r={{ insuranceShare: i.insuranceShare, amount: i.amount, currency: i.currency }} />
                  {i.hasOpenRequest && (
                    <span className="text-xs text-danger-800" data-ic-open-request="">
                      {t('raise.hasOpen')}
                    </span>
                  )}
                </span>
                <Chip on={on} onClick={() => onPick(on ? null : i)} disabled={i.hasOpenRequest} data-ic-pick={i.trxNumber}>
                  {on ? t('raise.picked') : t('raise.pick')}
                </Chip>
              </li>
            )
          })}
        </ul>
      )}
      {picked && (
        <p className="min-w-0 break-words text-sm" data-ic-picked="">
          <span className="text-xs text-muted-foreground">{t('raise.pickedInvoice')} </span>
          <Ltr>{picked.trxNumber}</Ltr>
        </p>
      )}
    </section>
  )
}

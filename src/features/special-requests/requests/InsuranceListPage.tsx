import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Ban, Check, Loader2, Undo2 } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import { SR_INSURANCE_STATES, type SrAccess, type SrInsuranceItem, type SrReason } from '@/core/models/special-requests'
import { usePermissions } from '@/core/permissions'
import { canAnswerSpecialRequestsInsurance, canListSpecialRequestsInsurance } from '@/core/special-requests/access'
import { approveBlock, insuranceRefuseBlock, sendBackBlock } from '@/core/special-requests/lists'
import { dayOf } from '@/core/special-requests/requests'
import { notify } from '@/core/services/notify'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import ScreenGate from '@/core/ui/ScreenGate'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { SR_KEYS, srListsApi } from './api'
import { NOTE_MAX } from './form'
import { Block, OpenRequest, RefuseFields, useListsSettled, WaitBadge } from './lists-parts'
import { Customer, LineItem, NS, RefusalBanner, RequestBadge, SrFrame, SrOff, StorePair, useSr, useSrAccess } from './parts'

type Tab = (typeof SR_INSURANCE_STATES)[number]

/**
 * Special requests — the insurance team's list (oms 1048, BackOffice spec 4780 / 4782, 4787): every store's insurance
 * requests waiting for the team, oldest first, each with how long it has waited and whether it is past its limit (in words);
 * the team approves, sends back to the store with what is missing, or refuses with a reason of the server's list (OTHER
 * with words) — a refusal cannot be sent without its reason. A second tab shows the ones sent back, waiting for the store.
 * The customer is masked (the team does not raise for the store). Behind `SpecialRequestsInsurance:03`; answering
 * `:02`. Cards, not a grid: nothing scrolls sideways.
 */
export default function InsuranceListPage() {
  const { t } = useSr()
  return (
    <SrFrame>
      <ScreenGate
        can={canListSpecialRequestsInsurance}
        ns={NS}
        keyPrefix="insuranceAccess"
        t={(k) => t(k)}
        title={t('insurance.title')}
        subtitle={t('insurance.subtitle')}
      >
        <InsuranceList />
      </ScreenGate>
    </SrFrame>
  )
}

function InsuranceList() {
  const { t } = useSr()
  const { access, off } = useSrAccess()
  const mayAnswer = canAnswerSpecialRequestsInsurance(usePermissions())
  const [tab, setTab] = useState<Tab>('Insurance')
  const list = useQuery({ queryKey: SR_KEYS.insurance(tab), queryFn: () => srListsApi.insurance(tab), retry: false, enabled: !off })
  const reasons = useQuery({ queryKey: SR_KEYS.insuranceReasons, queryFn: srListsApi.insuranceReasons, retry: false, staleTime: 3_600_000, enabled: mayAnswer && !off })
  const listOff = list.error instanceof ApiError && list.error.statusCode === 404
  if (off || listOff) return <SrOff />
  return (
    <div className="flex min-w-0 flex-col gap-3" data-sr-insurance-list="">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('store.show')}>
        {SR_INSURANCE_STATES.map((k) => (
          <Chip key={k} on={tab === k} onClick={() => setTab(k)} data-sr-tab={k}>
            {t(`insurance.tab.${k}`)}
          </Chip>
        ))}
      </div>
      {list.isError && <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(list.error, t('failed'))} />}
      {!list.data && !list.isError && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />}
      {list.data && (
        <>
          <p className="text-xs text-muted-foreground">{t('store.count', { n: fsi(String(list.data.length)) })}</p>
          {list.data.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-sr-empty="">
              {t(`insurance.empty.${tab}`)}
            </p>
          ) : (
            <ul className="flex min-w-0 flex-col gap-2">
              {list.data.map((item) => (
                <InsuranceCard
                  key={item.request.requestId}
                  item={item}
                  access={access.data}
                  reasons={reasons.data ?? []}
                  mayAnswer={mayAnswer && item.request.state === 'Insurance'}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function InsuranceCard({ item, access, reasons, mayAnswer }: { item: SrInsuranceItem; access: SrAccess | undefined; reasons: SrReason[]; mayAnswer: boolean }) {
  const { t } = useSr()
  const r = item.request
  return (
    <li className={'flex min-w-0 flex-col gap-2 rounded-lg border p-3 ' + (item.overdue ? 'border-danger-border' : 'border-border')} data-sr-request={r.requestId}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <RequestBadge request={r} />
        <WaitBadge wait={item} />
        <span className="text-xs">
          <StorePair request={r} />
        </span>
        <span className="text-xs text-muted-foreground">{t('lists.waitingSince', { date: fsi(dayOf(item.waitingSince)) })}</span>
        <span className="ms-auto">
          <OpenRequest requestId={r.requestId} />
        </span>
      </div>
      <Customer request={r} access={access} />
      <ul className="flex min-w-0 flex-col gap-1 text-sm">
        {r.lines.map((l) => (
          <li key={l.lineId} className="min-w-0 break-words">
            <LineItem line={l} /> <span className="text-xs text-muted-foreground">{t('line.qty', { qty: fsi(String(l.qty)) })}</span>
          </li>
        ))}
      </ul>
      {r.note && (
        <p className="break-words text-sm">
          <span className="text-xs text-muted-foreground">{t('request.note')}: </span>
          <bdi>{r.note}</bdi>
        </p>
      )}
      {mayAnswer && <InsuranceAnswer requestId={r.requestId} reasons={reasons} />}
    </li>
  )
}

type Mode = 'approve' | 'sendBack' | 'refuse'

/** The team's answer: approve (words optional), send back (what is missing), refuse (a reason of the list). */
function InsuranceAnswer({ requestId, reasons }: { requestId: string; reasons: SrReason[] }) {
  const { t } = useSr()
  const [mode, setMode] = useState<Mode | null>(null)
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const sending = useRef(false)
  const settled = useListsSettled()
  const send = useMutation({
    mutationFn: () =>
      mode === 'approve'
        ? srListsApi.approve(requestId, note.trim())
        : mode === 'sendBack'
          ? srListsApi.sendBack(requestId, note.trim())
          : srListsApi.refuseInsurance(requestId, reason, note.trim()),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t(`insurance.sent.${mode}`))
      setMode(null)
      settled(next)
    },
  })
  const block = mode === 'approve' ? approveBlock(note) : mode === 'sendBack' ? sendBackBlock(note) : mode === 'refuse' ? insuranceRefuseBlock(reason, note, reasons) : null
  const pick = (m: Mode) => {
    setMode(m)
    send.reset()
  }
  return (
    <div className="flex min-w-0 flex-col gap-2 border-t border-border/60 pt-2" data-sr-insurance-answer={requestId}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={mode === 'approve' ? 'primary' : 'outlined'} onClick={() => pick('approve')} data-sr-mode="approve">
          <Check className="h-3.5 w-3.5" aria-hidden />
          {t('insurance.approve')}
        </Button>
        <Button variant={mode === 'sendBack' ? 'primary' : 'outlined'} onClick={() => pick('sendBack')} data-sr-mode="sendBack">
          <Undo2 className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden />
          {t('insurance.sendBack')}
        </Button>
        <Button variant={mode === 'refuse' ? 'danger' : 'danger-outlined'} onClick={() => pick('refuse')} data-sr-mode="refuse">
          <Ban className="h-3.5 w-3.5" aria-hidden />
          {t('insurance.refuse')}
        </Button>
      </div>
      {mode === 'refuse' && <RefuseFields reasons={reasons} reason={reason} note={note} onReason={setReason} onNote={setNote} marker={requestId} />}
      {(mode === 'approve' || mode === 'sendBack') && (
        <Field label={mode === 'sendBack' ? t('insurance.sendBackNote') : t('lists.noteOptional')} className="min-w-0">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-sr-answer-note={mode} />
        </Field>
      )}
      {send.isError && <RefusalBanner error={send.error} titleKey="lists.refusedTitle" />}
      {mode && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Block block={block} prefix="lists.block" />
          <Button
            variant={mode === 'refuse' ? 'danger' : 'primary'}
            onClick={() => {
              if (sending.current || block) return
              sending.current = true
              send.mutate()
            }}
            disabled={block !== null || send.isPending}
            data-sr-answer-send={mode}
          >
            {send.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {t(`insurance.send.${mode}`)}
          </Button>
        </div>
      )}
    </div>
  )
}

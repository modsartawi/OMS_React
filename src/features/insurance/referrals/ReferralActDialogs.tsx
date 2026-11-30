import { useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, RotateCcw, Send, Undo2, UserCheck } from 'lucide-react'

import { apiErrorCode, apiErrorMessage } from '@/core/api'
import {
  ACT_REFERENCE_MAX,
  GIVE_BACK_REASONS,
  SETTLE_VERDICTS,
  type ReferralCaseInvoice,
  type ReferralGiveBackLine,
  type ReferralGiveBackResult,
  type ReferralSettleResult,
  type ReferralStoreRead,
} from '@/core/models/insurance-referral-support'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import { TD, TH } from '@/core/ui/sheet-table'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { formatPair, formatParts, fsi } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { formatFigure } from '@/core/util/number-format'
import {
  actLines,
  EMPTY_GIVE_BACK,
  emptySettle,
  giveBackProblems,
  outcomeTone,
  resendProblems,
  sentenceIn,
  settleShown,
  settleProblems,
  type ActProblem,
  type GiveBackForm,
  type ResendForm,
  type SettleForm,
} from './acts'
import { REFERRALS_KEY, referralsApi } from './api'
import { settleAttempts } from './banner'
import { actReasonText, outcomeText, storeStateSev, storeStateText } from './words'

/**
 * The three acts a case offers (ticket 4567; BackOffice 4564 Give back, 4566 Settle by hand and Re-send), each a dialog
 * opened from the banner the server's `allowedAction` chose. Each shows the store read that permits it and the lines it
 * concerns, takes a reason and a reference, and — after sending — the act's result in place. A refusal shows the
 * server's own sentence as it comes back (in the page's language half), with its code.
 *
 * 🔑 The user is the session's: no body names one. After any answer the case and the list are read again, so the banner,
 * the timeline row and the tiles follow what the server recorded.
 */
export type ActKind = 'giveBack' | 'settle' | 'resend'

export interface ActDialogProps {
  kind: ActKind
  invoice: ReferralCaseInvoice
  onClose: () => void
}

export default function ReferralActDialog({ kind, invoice, onClose }: ActDialogProps) {
  if (kind === 'giveBack') return <GiveBackDialog invoice={invoice} onClose={onClose} />
  if (kind === 'settle') return <SettleDialog invoice={invoice} onClose={onClose} />
  return <ResendDialog invoice={invoice} onClose={onClose} />
}

type Lang = 'en' | 'ar'
const useLang = (): Lang => (useTranslation().i18n.language?.startsWith('ar') ? 'ar' : 'en')

/** The case and the list are read again after any answer — success or refusal (a refusal may say the case moved on). */
function useReread() {
  const queryClient = useQueryClient()
  return () => void queryClient.invalidateQueries({ queryKey: REFERRALS_KEY })
}

function problemText(t: ReturnType<typeof useTranslation>['t'], p: ActProblem) {
  return p === 'referenceTooLong' ? t('dialog.problem.referenceTooLong', { max: fsi(ACT_REFERENCE_MAX) }) : t(`dialog.problem.${p}`)
}

/** The server's refusal, in the page's language, with its code. */
function Refusal({ error }: { error: unknown }) {
  const { t } = useTranslation('insurance-referrals')
  const lang = useLang()
  const code = apiErrorCode(error)
  return (
    <ErrorBanner title={t('dialog.refused')} message={sentenceIn(apiErrorMessage(error, t('dialog.failed')), lang)} className="p-2">
      {code && (
        <span className="mt-1 block text-xs" data-testid="referral-act-refusal-code">
          <Ltr>{code}</Ltr>
        </span>
      )}
    </ErrorBanner>
  )
}

function StoreReadLine({ read, label }: { read: ReferralStoreRead | null; label: string }) {
  const { t } = useTranslation('insurance-referrals')
  if (!read) return <p className="text-xs text-muted-foreground">{t('dialog.noStoreRead')}</p>
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm" data-testid="referral-act-store-read" data-state={read.state}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span>{t('dialog.storeOf', { store: fsi(read.storeCode) })}</span>
      <StatusBadge sev={storeStateSev(read.state)}>{storeStateText(t, read.state)}</StatusBadge>
      {(read.source || read.storeStatus) && (
        <span className="text-xs text-muted-foreground">
          <Ltr>{formatParts([read.source, read.storeStatus].filter(Boolean))}</Ltr>
        </span>
      )}
    </p>
  )
}

function LinesTable({ invoice }: { invoice: ReferralCaseInvoice }) {
  const { t } = useTranslation('insurance-referrals')
  const lines = actLines(invoice)
  if (lines.length === 0) return <p className="text-sm text-muted-foreground">{t('dialog.noLines')}</p>
  return (
    <table className="w-full text-sm" data-testid="referral-act-lines">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th className={TH}>{t('dialog.medication')}</th>
          <th className={`${TH} text-end`}>{t('dialog.held')}</th>
          <th className={`${TH} text-end`}>{t('dialog.pending')}</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((m) => (
          <tr key={m.serviceId} className="border-t border-border/60" data-testid="referral-act-line">
            <td className={TD}>
              <Ltr>{m.itemNumber ? formatPair(m.itemNumber, m.serviceId) : m.serviceId}</Ltr>
            </td>
            <td className={`${TD} text-end tabular-nums`}>
              <Ltr>{formatFigure(m.outstanding)}</Ltr>
            </td>
            <td className={`${TD} text-end tabular-nums`}>
              <Ltr>{formatFigure(m.pending)}</Ltr>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ResultLines({ title, lines }: { title: string; lines: ReferralGiveBackLine[] }) {
  const { t } = useTranslation('insurance-referrals')
  if (lines.length === 0) return null
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-semibold text-muted-foreground">{title}</span>
      <ul className="text-sm">
        {lines.map((l, i) => (
          <li key={`${l.serviceId}-${i}`} className="flex flex-wrap gap-2">
            <span>{t('list.medication', { item: fsi(l.itemNumber || l.serviceId), qty: fsi(formatFigure(l.quantity)) })}</span>
            {l.reason && <bdi className="text-muted-foreground">{l.reason}</bdi>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function GiveBackOutcome({ result }: { result: ReferralGiveBackResult }) {
  const { t } = useTranslation('insurance-referrals')
  const lang = useLang()
  return (
    <div className="flex flex-col gap-2" data-testid="referral-act-result" data-outcome={result.outcome}>
      <p className="flex flex-wrap items-center gap-2">
        <StatusBadge sev={outcomeTone(result.outcome)}>{outcomeText(t, result.outcome)}</StatusBadge>
        {result.message && <bdi className="text-sm">{sentenceIn(result.message, lang)}</bdi>}
      </p>
      {result.storeReads.map((r, i) => (
        <StoreReadLine key={`${r.storeCode}-${i}`} read={r} label={t('dialog.readInAct')} />
      ))}
      <ResultLines title={t('dialog.result.givenBack')} lines={result.givenBack} />
      <ResultLines title={t('dialog.result.neverReached')} lines={result.neverReached} />
      <ResultLines title={t('dialog.result.unresolved')} lines={result.unresolved} />
    </div>
  )
}

function SettleOutcome({ result }: { result: ReferralSettleResult }) {
  const { t } = useTranslation('insurance-referrals')
  const lang = useLang()
  const shown = settleShown(result)
  return (
    <div className="flex flex-col gap-2" data-testid="referral-act-result" data-outcome={result.outcome} data-shown={shown.outcome}>
      <p className="flex flex-wrap items-center gap-2">
        <StatusBadge sev={outcomeTone(shown.outcome)}>{outcomeText(t, shown.outcome)}</StatusBadge>
        {shown.giveBackBlocked ? (
          <span className="text-sm" data-testid="referral-settle-give-back-blocked">
            {t('settle.giveBackBlocked', { trx: fsi(result.trxNumber) })}
          </span>
        ) : (
          result.message && <bdi className="text-sm">{sentenceIn(result.message, lang)}</bdi>
        )}
      </p>
      {!result.giveBack &&
        result.storeReads.map((r, i) => <StoreReadLine key={`${r.storeCode}-${i}`} read={r} label={t('dialog.readInAct')} />)}
      {result.giveBack && (
        <div className="flex flex-col gap-1 rounded-md border border-border/60 p-2">
          <span className="text-xs font-semibold text-muted-foreground">{t('settle.followedBy')}</span>
          <GiveBackOutcome result={result.giveBack} />
        </div>
      )}
    </div>
  )
}

/** The dialog's frame: before sending, Cancel and the act; after an answer, Close only (a second send changes nothing). */
function ActFrame({
  title,
  busy,
  done,
  problems,
  onSend,
  onClose,
  sendLabel,
  sendIcon,
  testId,
  children,
}: {
  title: string
  busy: boolean
  done: boolean
  problems: ActProblem[]
  onSend: () => void
  onClose: () => void
  sendLabel: string
  sendIcon: ReactNode
  testId: string
  children: ReactNode
}) {
  const { t } = useTranslation('insurance-referrals')
  const close = () => {
    if (!busy) onClose()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSend()
  }
  return (
    <Modal
      open
      onClose={close}
      title={title}
      width="38rem"
      dismissable={!busy}
      footer={
        done ? (
          <Button variant="primary" onClick={close} data-testid="referral-act-close">
            {t('dialog.close')}
          </Button>
        ) : (
          <>
            <Button variant="text" onClick={close} disabled={busy}>
              {t('dialog.cancel')}
            </Button>
            <Button
              variant="primary"
              aria-disabled={problems.length > 0 || busy}
              title={problems.length > 0 ? problemText(t, problems[0]) : undefined}
              onClick={onSend}
              data-testid="referral-act-send"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : sendIcon}
              {busy ? t('dialog.sending') : sendLabel}
            </Button>
          </>
        )
      }
    >
      <form className="flex flex-col gap-3 text-sm" onSubmit={submit} noValidate data-testid={testId}>
        {children}
      </form>
    </Modal>
  )
}

function ReferenceField({ value, onChange, required, problems, tried }: { value: string; onChange: (v: string) => void; required: boolean; problems: ActProblem[]; tried: boolean }) {
  const { t } = useTranslation('insurance-referrals')
  const p = problems.find((x) => x === 'referenceTooLong' || (tried && x === 'referenceMissing'))
  return (
    <Field
      label={required ? t('settle.reference') : t('dialog.reference')}
      hint={required ? t('settle.referenceHint') : t('dialog.referenceHint')}
      error={p ? problemText(t, p) : undefined}
    >
      {required ? (
        <Textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} className="w-full" data-testid="referral-act-reference" />
      ) : (
        <Input value={value} onChange={(e) => onChange(e.target.value)} data-testid="referral-act-reference" />
      )}
    </Field>
  )
}

// ── Give back ─────────────────────────────────────────────────────────────────────────────

function GiveBackDialog({ invoice, onClose }: { invoice: ReferralCaseInvoice; onClose: () => void }) {
  const { t } = useTranslation('insurance-referrals')
  const reread = useReread()
  const [form, setForm] = useState<GiveBackForm>(EMPTY_GIVE_BACK)
  const [tried, setTried] = useState(false)
  const problems = giveBackProblems(form)
  const act = useMutation({ mutationFn: (sent: GiveBackForm) => referralsApi.giveBack(invoice.trxNumber, sent), onSettled: reread })
  const send = () => {
    setTried(true)
    if (problems.length > 0 || act.isPending || act.isSuccess) return
    act.mutate(form)
  }
  return (
    <ActFrame
      title={t('giveBack.title', { trx: fsi(invoice.trxNumber) })}
      busy={act.isPending}
      done={act.isSuccess}
      problems={problems}
      onSend={send}
      onClose={onClose}
      sendLabel={t('giveBack.send')}
      sendIcon={<Undo2 className="h-3.5 w-3.5" aria-hidden />}
      testId="referral-give-back-dialog"
    >
      <StoreReadLine read={invoice.storeRead} label={t('dialog.readAtOpen')} />
      <p className="text-xs text-muted-foreground">{t('giveBack.note')}</p>
      <LinesTable invoice={invoice} />
      {act.isError && <Refusal error={act.error} />}
      {act.isSuccess ? (
        <GiveBackOutcome result={act.data} />
      ) : (
        <>
          <Field label={t('dialog.reason')} error={tried && problems.includes('reasonMissing') ? problemText(t, 'reasonMissing') : undefined}>
            <Select value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value as GiveBackForm['reason'] }))} data-testid="referral-act-reason">
              <option value="" disabled>
                {t('dialog.choose')}
              </option>
              {GIVE_BACK_REASONS.map((r) => (
                <option key={r} value={r}>
                  {actReasonText(t, r)}
                </option>
              ))}
            </Select>
          </Field>
          <ReferenceField value={form.reference} onChange={(reference) => setForm((f) => ({ ...f, reference }))} required={false} problems={problems} tried={tried} />
        </>
      )}
    </ActFrame>
  )
}

// ── Settle by hand ────────────────────────────────────────────────────────────────────────

function SettleDialog({ invoice, onClose }: { invoice: ReferralCaseInvoice; onClose: () => void }) {
  const { t } = useTranslation('insurance-referrals')
  const reread = useReread()
  const attempts = settleAttempts(invoice)
  const [form, setForm] = useState<SettleForm>(emptySettle(attempts.length === 1 ? attempts[0].attemptId : ''))
  const [tried, setTried] = useState(false)
  const problems = settleProblems(form)
  const act = useMutation({ mutationFn: (sent: SettleForm) => referralsApi.settle(sent), onSettled: reread })
  const send = () => {
    setTried(true)
    if (problems.length > 0 || act.isPending || act.isSuccess) return
    act.mutate(form)
  }
  return (
    <ActFrame
      title={t('settle.title', { trx: fsi(invoice.trxNumber) })}
      busy={act.isPending}
      done={act.isSuccess}
      problems={problems}
      onSend={send}
      onClose={onClose}
      sendLabel={t('settle.send')}
      sendIcon={<UserCheck className="h-3.5 w-3.5" aria-hidden />}
      testId="referral-settle-dialog"
    >
      <StoreReadLine read={invoice.storeRead} label={t('dialog.readAtOpen')} />
      {act.isError && <Refusal error={act.error} />}
      {act.isSuccess ? (
        <SettleOutcome result={act.data} />
      ) : (
        <>
          <Field label={t('settle.attempt')} error={tried && problems.includes('attemptMissing') ? problemText(t, 'attemptMissing') : undefined}>
            <Select value={form.attemptId} onChange={(e) => setForm((f) => ({ ...f, attemptId: e.target.value }))} data-testid="referral-settle-attempt">
              {attempts.length !== 1 && (
                <option value="" disabled>
                  {t('dialog.choose')}
                </option>
              )}
              {attempts.map((a) => (
                <option key={a.attemptId} value={a.attemptId}>
                  {t('settle.attemptOption', { at: fsi(formatDateTime(a.at)), qty: fsi(formatFigure(a.quantity)), id: fsi(a.attemptId) })}
                </option>
              ))}
            </Select>
          </Field>
          <div role="radiogroup" aria-label={t('settle.verdict')} className="flex flex-col gap-1.5" data-testid="referral-settle-verdicts">
            <span className="text-xs font-medium text-muted-foreground">{t('settle.verdict')}</span>
            {SETTLE_VERDICTS.map((v) => (
              <Chip
                key={v}
                on={form.verdict === v}
                onClick={() => setForm((f) => ({ ...f, verdict: v }))}
                className="h-auto flex-col items-start gap-0 px-3 py-1.5 text-start"
                data-testid="referral-settle-verdict"
                data-verdict={v}
              >
                <span className="font-semibold">{t(`settle.verdicts.${v}.title`)}</span>
                <span className="text-xs">{t(`settle.verdicts.${v}.note`)}</span>
              </Chip>
            ))}
            {tried && problems.includes('verdictMissing') && <span className="text-xs text-danger-800">{problemText(t, 'verdictMissing')}</span>}
          </div>
          <ReferenceField value={form.reference} onChange={(reference) => setForm((f) => ({ ...f, reference }))} required problems={problems} tried={tried} />
        </>
      )}
    </ActFrame>
  )
}

// ── Re-send ───────────────────────────────────────────────────────────────────────────────

function ResendDialog({ invoice, onClose }: { invoice: ReferralCaseInvoice; onClose: () => void }) {
  const { t } = useTranslation('insurance-referrals')
  const reread = useReread()
  const [form, setForm] = useState<ResendForm>({ reference: '' })
  const problems = resendProblems(form)
  const act = useMutation({ mutationFn: (sent: ResendForm) => referralsApi.resendCancel(invoice.trxNumber, sent), onSettled: reread })
  const send = () => {
    if (problems.length > 0 || act.isPending || act.isSuccess) return
    act.mutate(form)
  }
  return (
    <ActFrame
      title={t('resend.title', { trx: fsi(invoice.trxNumber) })}
      busy={act.isPending}
      done={act.isSuccess}
      problems={problems}
      onSend={send}
      onClose={onClose}
      sendLabel={t('resend.send')}
      sendIcon={<Send className="h-3.5 w-3.5" aria-hidden />}
      testId="referral-resend-dialog"
    >
      <p className="text-xs text-muted-foreground">{t('resend.note')}</p>
      <LinesTable invoice={invoice} />
      {act.isError && <Refusal error={act.error} />}
      {act.isSuccess ? (
        <GiveBackOutcome result={act.data} />
      ) : (
        <ReferenceField value={form.reference} onChange={(reference) => setForm({ reference })} required={false} problems={problems} tried={false} />
      )}
    </ActFrame>
  )
}

/** The banner's "read the store again" — a read, not an act: View is enough. */
export function ReadAgainButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  const { t } = useTranslation('insurance-referrals')
  return (
    <Button variant="outlined" onClick={onClick} disabled={busy} data-testid="referral-banner-button" data-kind="readAgain">
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden />}
      {t('banner.button.readAgain')}
    </Button>
  )
}

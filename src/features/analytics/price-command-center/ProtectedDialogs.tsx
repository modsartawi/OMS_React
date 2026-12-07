import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import {
  PROTECTED_NOTE_MAX,
  PROTECTED_SCOPE_VALUE_MAX,
  PROTECTED_SCOPES,
  type ChangeProtectedBody,
  type ProtectBody,
  type ProtectedEntryView,
  type ProtectedReason,
  type ProtectedScope,
} from '@/core/models/price-watch-protected'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { formatCount, fsi } from '@/core/util/bidi'
import { dayOf, protectBody, protectProblem, reasonName, refusalOf, reviewDateProblem, todayIso, type ProtectForm } from './protected'

const NS = 'price-command-center'

/**
 * A refused protected-list action (oms 1055): the tab's own words for a code it knows (the server's message is English
 * only), else the server's sentence; the code beside it. PWT-00083 on a brand or sub-category says that it holds
 * another category manager's products.
 */
export function ProtectedRefusal({ err, scope, maxReviewDate }: { err: unknown; scope: ProtectedScope; maxReviewDate: string }) {
  const { t } = useTranslation(NS)
  const code = apiErrorCode(err)
  const known = refusalOf(code, scope)
  const message = known
    ? t(`protectedList.refusal.${known}`, { max: fsi(dayOf(maxReviewDate)) })
    : apiErrorMessage(err, t('protectedList.failedHint'))
  return (
    <ErrorBanner className="p-2" title={t('protectedList.refused')} message={message}>
      {code && (
        <span className="font-mono text-xs" data-protected-refusal={code}>
          <Ltr>{code}</Ltr>
        </span>
      )}
    </ErrorBanner>
  )
}

/** The words for a problem the form has before it is sent (`protectProblem`). */
function useProblemWords() {
  const { t } = useTranslation(NS)
  return (problem: string | null, maxReviewDate: string) =>
    problem === null ? undefined : t(`protectedList.problem.${problem}`, { max: fsi(dayOf(maxReviewDate)), limit: fsi(String(PROTECTED_NOTE_MAX)) })
}

function ReasonSelect({ value, reasons, onChange, disabled, allowKeep }: {
  value: string
  reasons: readonly ProtectedReason[]
  onChange: (code: string) => void
  disabled: boolean
  /** Change: a blank reason keeps the current one. */
  allowKeep?: boolean
}) {
  const { t, i18n } = useTranslation(NS)
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} data-protected-reason="">
      <option value="">{allowKeep ? t('protectedList.form.reasonKeep') : t('protectedList.form.reasonPick')}</option>
      {reasons.map((r) => (
        <option key={r.reasonCode} value={r.reasonCode}>
          {fsi(reasonName(r.nameEn, r.nameAr, i18n.language) || r.reasonCode)}
        </option>
      ))}
    </Select>
  )
}

function ReviewDateInput({ value, maxReviewDate, onChange, disabled, error }: {
  value: string
  maxReviewDate: string
  onChange: (day: string) => void
  disabled: boolean
  error: string | undefined
}) {
  const { t } = useTranslation(NS)
  return (
    <Field label={t('protectedList.form.reviewDate')} hint={t('protectedList.form.reviewDateHint', { max: fsi(dayOf(maxReviewDate)) })} error={error}>
      <Input type="date" value={value} max={dayOf(maxReviewDate)} onChange={(e) => onChange(e.target.value)} disabled={disabled} data-protected-review="" />
    </Field>
  )
}

function NoteInput({ value, onChange, disabled, hint }: { value: string; onChange: (note: string) => void; disabled: boolean; hint?: string }) {
  const { t } = useTranslation(NS)
  return (
    <Field
      label={
        <span className="flex items-baseline justify-between gap-2">
          {t('protectedList.form.note')}
          <span className="font-normal tabular-nums text-muted-foreground">
            <Ltr>{formatCount(value.trim().length, PROTECTED_NOTE_MAX)}</Ltr>
          </span>
        </span>
      }
      hint={hint}
    >
      <Textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} dir="auto" disabled={disabled} className="w-full" data-protected-note="" />
    </Field>
  )
}

function Footer({ busy, ready, label, onClose, onConfirm, tone = 'primary' }: {
  busy: boolean
  ready: boolean
  label: string
  onClose: () => void
  onConfirm: () => void
  tone?: 'primary' | 'danger'
}) {
  const { t } = useTranslation(NS)
  // One send per Confirm: a second click before `busy` shows is ignored. The latch opens again once the send settles
  // (busy back to false), so a refused send may be corrected and sent again.
  const sending = useRef(false)
  const wasBusy = useRef(busy)
  if (wasBusy.current && !busy) sending.current = false
  wasBusy.current = busy
  const confirm = () => {
    if (!ready || busy || sending.current) return
    sending.current = true
    onConfirm()
  }
  return (
    <>
      <Button variant="text" onClick={onClose} disabled={busy}>
        {t('protectedList.cancel')}
      </Button>
      <Button variant={tone} disabled={!ready || busy} onClick={confirm} data-protected-confirm="">
        {busy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
        {busy ? t('protectedList.sending') : label}
      </Button>
    </>
  )
}

/**
 * Protect a product, a brand or a sub-category — or, for an offer, protect it as changed. The scope, a reason, an optional
 * note and a review date after today, no later than the limit (checked before sending, PWT-00082).
 */
export function ProtectDialog({ title, confirmLabel, initial, reasons, maxReviewDate, busy, error, onEdit, onConfirm, onClose }: {
  title: string
  confirmLabel: string
  initial: ProtectForm
  reasons: readonly ProtectedReason[]
  maxReviewDate: string
  busy: boolean
  error: unknown
  onEdit: () => void
  onConfirm: (body: ProtectBody) => void
  onClose: () => void
}) {
  const { t } = useTranslation(NS)
  const words = useProblemWords()
  const [form, setForm] = useState<ProtectForm>(initial)
  const set = (patch: Partial<ProtectForm>) => {
    setForm((f) => ({ ...f, ...patch }))
    onEdit()
  }
  const problem = protectProblem(form, todayIso(), maxReviewDate)
  const dateProblem = reviewDateProblem(form.reviewDate, todayIso(), maxReviewDate)
  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      dismissable={!busy}
      title={title}
      width="34rem"
      footer={<Footer busy={busy} ready={problem === null} label={confirmLabel} onClose={onClose} onConfirm={() => onConfirm(protectBody(form))} />}
    >
      <div className="flex flex-col gap-3" data-protect-dialog="">
        <div className="flex flex-wrap gap-3">
          <Field label={t('protectedList.form.scopeKind')} className="w-44">
            <Select value={form.scopeKind} onChange={(e) => set({ scopeKind: e.target.value as ProtectedScope })} disabled={busy} data-protected-scope-kind="">
              {PROTECTED_SCOPES.map((s) => (
                <option key={s} value={s}>
                  {t(`protectedList.scope.${s}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t(`protectedList.form.scopeValue.${form.scopeKind}`)} hint={t(`protectedList.form.scopeValueHint.${form.scopeKind}`)} className="min-w-48 flex-1">
            <Input
              value={form.scopeValue}
              maxLength={PROTECTED_SCOPE_VALUE_MAX}
              onChange={(e) => set({ scopeValue: e.target.value })}
              disabled={busy}
              dir="ltr"
              data-protected-scope-value=""
            />
          </Field>
        </div>
        <Field label={t('protectedList.form.reason')}>
          <ReasonSelect value={form.reason} reasons={reasons} onChange={(reason) => set({ reason })} disabled={busy} />
        </Field>
        <NoteInput value={form.note} onChange={(note) => set({ note })} disabled={busy} />
        <ReviewDateInput
          value={form.reviewDate}
          maxReviewDate={maxReviewDate}
          onChange={(reviewDate) => set({ reviewDate })}
          disabled={busy}
          error={words(dateProblem, maxReviewDate)}
        />
        {form.scopeKind !== 'PRODUCT' && <p className="text-xs text-muted-foreground">{t('protectedList.form.scopeOwnership')}</p>}
        {problem !== null && problem !== dateProblem && problem !== 'noteTooLong' && (
          <p className="text-xs text-muted-foreground" data-protected-problem={problem}>
            {words(problem, maxReviewDate)}
          </p>
        )}
        {problem === 'noteTooLong' && <p className="text-xs text-danger">{words(problem, maxReviewDate)}</p>}
        {error != null && <ProtectedRefusal err={error} scope={form.scopeKind} maxReviewDate={maxReviewDate} />}
      </div>
    </Modal>
  )
}

/** Renew: a new review date, the same rules as protecting; the entry stays in force throughout. */
export function RenewDialog({ entry, defaultReviewDate, maxReviewDate, busy, error, onEdit, onConfirm, onClose }: {
  entry: ProtectedEntryView
  defaultReviewDate: string
  maxReviewDate: string
  busy: boolean
  error: unknown
  onEdit: () => void
  onConfirm: (reviewDate: string) => void
  onClose: () => void
}) {
  const { t } = useTranslation(NS)
  const words = useProblemWords()
  const [day, setDay] = useState(dayOf(defaultReviewDate))
  const problem = reviewDateProblem(day, todayIso(), maxReviewDate)
  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      dismissable={!busy}
      title={t('protectedList.renew.title')}
      width="28rem"
      footer={<Footer busy={busy} ready={problem === null} label={t('protectedList.renew.confirm')} onClose={onClose} onConfirm={() => onConfirm(day)} />}
    >
      <div className="flex flex-col gap-3" data-renew-dialog={entry.entryId}>
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {t('protectedList.renew.note', { scope: t(`protectedList.scope.${entry.scopeKind}`), value: fsi(entry.scopeValue), date: fsi(dayOf(entry.reviewDate)) })}
        </p>
        <ReviewDateInput
          value={day}
          maxReviewDate={maxReviewDate}
          onChange={(d) => {
            setDay(d)
            onEdit()
          }}
          disabled={busy}
          error={words(problem, maxReviewDate)}
        />
        {error != null && <ProtectedRefusal err={error} scope={entry.scopeKind} maxReviewDate={maxReviewDate} />}
      </div>
    </Modal>
  )
}

/** Change: a new reason and/or note (a blank reason keeps the current one). */
export function ChangeDialog({ entry, reasons, maxReviewDate, busy, error, onEdit, onConfirm, onClose }: {
  entry: ProtectedEntryView
  reasons: readonly ProtectedReason[]
  maxReviewDate: string
  busy: boolean
  error: unknown
  onEdit: () => void
  onConfirm: (body: ChangeProtectedBody) => void
  onClose: () => void
}) {
  const { t } = useTranslation(NS)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState(entry.note)
  const tooLong = note.trim().length > PROTECTED_NOTE_MAX
  const same = (reason === '' || reason === entry.reasonCode) && note.trim() === entry.note.trim()
  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      dismissable={!busy}
      title={t('protectedList.change.title')}
      width="32rem"
      footer={
        <Footer
          busy={busy}
          ready={!tooLong && !same}
          label={t('protectedList.change.confirm')}
          onClose={onClose}
          onConfirm={() => onConfirm({ reason, note: note.trim() })}
        />
      }
    >
      <div className="flex flex-col gap-3" data-change-dialog={entry.entryId}>
        <Field label={t('protectedList.form.reason')}>
          <ReasonSelect
            value={reason}
            reasons={reasons}
            onChange={(r) => {
              setReason(r)
              onEdit()
            }}
            disabled={busy}
            allowKeep
          />
        </Field>
        <NoteInput
          value={note}
          onChange={(n) => {
            setNote(n)
            onEdit()
          }}
          disabled={busy}
        />
        {tooLong && <p className="text-xs text-danger">{t('protectedList.problem.noteTooLong', { limit: fsi(String(PROTECTED_NOTE_MAX)) })}</p>}
        {error != null && <ProtectedRefusal err={error} scope={entry.scopeKind} maxReviewDate={maxReviewDate} />}
      </div>
    </Modal>
  )
}

/** End: the entry's products may alert again from the next evaluation. Only a person ends an entry. */
export function EndDialog({ entry, maxReviewDate, busy, error, onConfirm, onClose }: {
  entry: ProtectedEntryView
  maxReviewDate: string
  busy: boolean
  error: unknown
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation(NS)
  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      dismissable={!busy}
      title={t('protectedList.end.title')}
      width="28rem"
      footer={<Footer busy={busy} ready label={t('protectedList.end.confirm')} onClose={onClose} onConfirm={onConfirm} tone="danger" />}
    >
      <div className="flex flex-col gap-3" data-end-dialog={entry.entryId}>
        <p className="text-sm">{t('protectedList.end.note', { scope: t(`protectedList.scope.${entry.scopeKind}`), value: fsi(entry.scopeValue) })}</p>
        {error != null && <ProtectedRefusal err={error} scope={entry.scopeKind} maxReviewDate={maxReviewDate} />}
      </div>
    </Modal>
  )
}

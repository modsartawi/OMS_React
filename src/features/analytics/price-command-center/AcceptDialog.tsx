import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2 } from 'lucide-react'
import { apiErrorCode, apiErrorMessage } from '@/core/api'
import { ACCEPT_NOTE_MAX, PRICE_ALERT_ERRORS, type AcceptAlertBody, type PriceAlertView } from '@/core/models/price-watch'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import Textarea from '@/core/ui/Textarea'
import { formatCount, fsi } from '@/core/util/bidi'
import { acceptBody, acceptProblem } from './alerts'

const NS = 'price-command-center'

/**
 * Accept a price alert (oms 1054, BackOffice spec 4922 / ticket 4925): an optional note, saved with the accept. An empty
 * note is a whole accept. A refusal stays in the dialog with its code, so the note is not lost.
 *
 * Mounted only while open (keyed by the alert), so a fresh opening never carries the last accept's note.
 */
export default function AcceptDialog({
  alert,
  busy,
  error,
  onEdit,
  onConfirm,
  onClose,
}: {
  alert: PriceAlertView
  busy: boolean
  error: unknown
  /** The note changed — the caller clears its last refusal. */
  onEdit: () => void
  onConfirm: (body: AcceptAlertBody) => void
  onClose: () => void
}) {
  const [note, setNote] = useState('')
  // One send per Accept: a second click before `busy` shows is ignored; editing opens the latch again.
  const sending = useRef(false)
  if (!busy && error != null) sending.current = false
  return (
    <AcceptDialogView
      alert={alert}
      note={note}
      busy={busy}
      error={error}
      onNote={(n) => {
        setNote(n)
        sending.current = false
        onEdit()
      }}
      onConfirm={(body) => {
        if (sending.current) return
        sending.current = true
        onConfirm(body)
      }}
      onClose={onClose}
    />
  )
}

/** The dialog as drawn from its state — exported for the component test. */
export function AcceptDialogView({
  alert,
  note,
  busy,
  error,
  onNote,
  onConfirm,
  onClose,
}: {
  alert: PriceAlertView
  note: string
  busy: boolean
  error: unknown
  onNote: (note: string) => void
  onConfirm: (body: AcceptAlertBody) => void
  onClose: () => void
}) {
  const { t } = useTranslation(NS)
  const problem = acceptProblem(note)
  const ready = problem === null && !busy
  const code = error != null ? apiErrorCode(error) : null
  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      dismissable={!busy}
      title={t('accept.title')}
      width="32rem"
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={busy}>
            {t('accept.cancel')}
          </Button>
          <Button variant="primary" disabled={!ready} onClick={() => ready && onConfirm(acceptBody(note))} data-accept-confirm="">
            {busy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden />}
            {busy ? t('accept.sending') : t('accept.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-accept-dialog={alert.alertId}>
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {t('accept.intro', { material: fsi(alert.materialNumber), competitor: fsi(alert.competitorCode) })}
        </p>
        <Field
          label={
            <span className="flex items-baseline justify-between gap-2">
              {t('accept.noteLabel')}
              <span className="font-normal tabular-nums text-muted-foreground">
                <Ltr>{formatCount(note.trim().length, ACCEPT_NOTE_MAX)}</Ltr>
              </span>
            </span>
          }
          hint={t('accept.noteHint')}
          error={problem === 'noteTooLong' ? t('accept.noteTooLong', { max: fsi(String(ACCEPT_NOTE_MAX)) }) : undefined}
        >
          <Textarea value={note} onChange={(e) => onNote(e.target.value)} rows={3} dir="auto" disabled={busy} className="w-full" data-accept-note="" />
        </Field>
        {error != null && (
          <ErrorBanner className="p-2" title={t('alerts.decisionFailed')} message={code === PRICE_ALERT_ERRORS.alertChanged ? t('alerts.changed') : apiErrorMessage(error, t('alerts.failedHint'))}>
            {code && (
              <span className="font-mono text-xs" data-accept-refusal={code}>
                <Ltr>{code}</Ltr>
              </span>
            )}
          </ErrorBanner>
        )}
      </div>
    </Modal>
  )
}

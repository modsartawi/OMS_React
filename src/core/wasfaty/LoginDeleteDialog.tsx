import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Loader2, Trash2 } from 'lucide-react'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import { deleteConfirmed, deleteFoundNothing } from './login'
import LoginRefusal from './LoginRefusal'

/**
 * Delete a Wasfaty login (oms 1085; BackOffice spec 5059, door 5063) — the app's dialog, never a browser `confirm`. It asks
 * for the login's code to be typed again; Delete stays disabled until the typed code matches (`deleteConfirmed`: trimmed,
 * case-blind, as the door compares it). The typed text goes to the door as typed (`onDelete`), and the door decides.
 *
 * A refusal (`WFL-00005` the code typed does not match, `WFL-00006` no login for this code) shows in the dialog in the
 * page's own words (`ns`, `refusal.<code>`); the dialog stays open so the operator can read it. Words: `delete.*` of `ns`.
 *
 * Review of spec 5059: `WFL-00006` means the login is already gone (someone else deleted it) — there is nothing to retry,
 * so `onGone` runs (the page returns to the list, forgets the login and says so) instead of leaving a stale form open.
 */
export default function LoginDeleteDialog({
  ns,
  code,
  open,
  testId,
  onClose,
  onDelete,
  onDeleted,
  onGone,
}: {
  ns: string
  /** The login's code (store code / staff id) as the form shows it. */
  code: string
  open: boolean
  /** The dialog's test id prefix: `-typed` is the box, `-confirm` the Delete button. */
  testId: string
  onClose: () => void
  /** Sends the delete with the code as typed; answers the deleted code. */
  onDelete: (typed: string) => Promise<string>
  onDeleted: (deletedCode: string) => void
  /** The door found no login to delete (`WFL-00006`). */
  onGone: () => void
}) {
  const { t } = useTranslation(ns)
  const [typed, setTyped] = useState('')
  const del = useMutation({
    mutationFn: () => onDelete(typed),
    onSuccess: (deletedCode) => onDeleted(deletedCode),
    onError: (error) => {
      if (deleteFoundNothing(error)) onGone()
    },
  })
  const busy = del.isPending
  const ready = deleteConfirmed(code, typed)

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      onShow={() => {
        setTyped('')
        del.reset()
      }}
      dismissable={!busy}
      title={t('delete.title')}
      width="28rem"
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={busy} data-testid={`${testId}-cancel`}>
            {t('delete.cancel')}
          </Button>
          <Button variant="danger" disabled={!ready || busy} onClick={() => ready && del.mutate()} data-testid={`${testId}-confirm`}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />}
            {busy ? t('delete.deleting') : t('delete.confirm')}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready && !busy) del.mutate()
        }}
        data-delete-dialog={code}
      >
        <p className="text-sm">
          {t('delete.explain')}{' '}
          <span className="font-mono font-medium">
            <Ltr>{code}</Ltr>
          </span>
        </p>
        <Field label={t('delete.box')}>
          <Input
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value)
              if (del.isError) del.reset()
            }}
            dir="ltr"
            autoComplete="off"
            disabled={busy}
            data-testid={`${testId}-typed`}
          />
        </Field>
        {del.isError && <LoginRefusal error={del.error} ns={ns} titleKey="delete.refusedTitle" />}
      </form>
    </Modal>
  )
}

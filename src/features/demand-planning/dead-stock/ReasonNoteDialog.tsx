import { useState, type ReactNode } from 'react'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'

/** The words of the dialog, each already in the page's language. */
export interface ReasonNoteWords {
  title: string
  pick: string
  placeholder: string
  note: string
  noteHint: string
  cancel: string
  confirm: string
  /** What each block says, by the code `block` returns. */
  errors: Record<string, string>
}

/**
 * A choice from the server's list and a note, saved together: the shell of the dead stock's two dialogs (refuse a
 * return with a reason, mark an item that sells nowhere). The caller's `block` is the rule (which choice, when a note,
 * how long): the dialog shows what it says under the field it is about, only once the person has tried to save, and
 * saves nothing itself. It opens on `initial` with an empty note, and stays open until the caller closes it, so a
 * failure keeps what was typed.
 */
export default function ReasonNoteDialog({
  open,
  busy,
  words,
  intro,
  initial = '',
  options,
  noteMax,
  block,
  markers,
  onClose,
  onConfirm,
}: {
  open: boolean
  busy: boolean
  words: ReasonNoteWords
  /** Said above the fields (what is being decided). */
  intro?: ReactNode
  /** The choice the dialog opens on; '' = none. */
  initial?: string
  options: readonly { value: string; label: string }[]
  noteMax: number
  /** Why it cannot be saved, else null. `note` and `noteTooLong` are the note's; any other code is the choice's. */
  block: (choice: string, note: string) => string | null
  /** The data markers of the choice, the note and the confirm button (the drives find them by these). */
  markers: { choice: string; note: string; confirm: string }
  onClose: () => void
  onConfirm: (choice: string, note: string) => void
}) {
  const [choice, setChoice] = useState('')
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const blocked = block(choice, note)
  const ofNote = blocked === 'note' || blocked === 'noteTooLong'
  return (
    <Modal
      open={open}
      onClose={onClose}
      onShow={() => {
        setChoice(initial)
        setNote('')
        setTried(false)
      }}
      dismissable={!busy}
      title={words.title}
      footer={
        <>
          <Button variant="outlined" onClick={onClose} disabled={busy}>
            {words.cancel}
          </Button>
          <Button
            onClick={() => {
              setTried(true)
              if (!blocked) onConfirm(choice, note)
            }}
            disabled={busy}
            {...{ [markers.confirm]: '' }}
          >
            {words.confirm}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {intro}
        <Field label={words.pick} error={tried && blocked && !ofNote ? words.errors[blocked] : undefined}>
          <Select value={choice} onChange={(e) => setChoice(e.target.value)} className="w-full" {...{ [markers.choice]: '' }}>
            <option value="">{words.placeholder}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={words.note} hint={words.noteHint} error={tried && blocked && ofNote ? words.errors[blocked] : undefined}>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={noteMax + 50}
            className="w-full"
            {...{ [markers.note]: '' }}
          />
        </Field>
      </div>
    </Modal>
  )
}

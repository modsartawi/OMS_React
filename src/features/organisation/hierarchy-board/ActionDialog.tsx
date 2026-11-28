import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Button from '@/core/ui/Button'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Input from '@/core/ui/Input'
import Ltr from '@/core/ui/Ltr'
import Modal from '@/core/ui/Modal'
import Select from '@/core/ui/Select'
import Textarea from '@/core/ui/Textarea'
import { formatCount, fsi } from '@/core/util/bidi'
import { useDebounced } from '@/core/util/use-debounced'
import { hierarchyBoardApi, type OrgDoor } from './api'
import { datedBody, datedProblems, latinNameProblem, NAME_EN_MAX, NOTE_MAX, whenLine, type DatedForm } from './dialog-form'
import PreviewTable from './PreviewTable'
import { REASON_CODES } from './reasons'
import { orgRefusal, serverSide, warningKey, type OrgRefusal } from './refusals'
import type { OrgChangeResult, OrgDated, OrgWarning } from './wire'

export interface ActionDialogProps<B> {
  /** `data-action-dialog` value, for the drive. */
  hook: string
  title: string
  /** The command's door; its `…/Preview` twin gives the OMS table. */
  door: OrgDoor
  /** The date field and the when line (false for the doors that take no date: rename, people). */
  dated?: boolean
  /** The reason and the note (false for the people doors). */
  annotated?: boolean
  /** The date the field starts on: the board's as-of day. */
  defaultDate: string
  today: string
  /** The date field's label when "Effective date" is not what the door means (first vacant day, last day, …). */
  dateLabel?: string
  /** The body from the shared part; null while the action's own fields are incomplete (no preview, no Save). */
  body: (dated: Required<OrgDated>) => B | null
  /** The action's own fields' problems already shown by the action: Save stays off. */
  blocked?: boolean
  onClose: () => void
  onDone?: (result: OrgChangeResult) => void
  /** The action's own content, first; a function of the shared form when it reads the date (a cover's last day). */
  children?: ReactNode | ((form: DatedForm) => ReactNode)
}

/**
 * The frame every board action shares (ticket 1002, prototype 4408): the action's own content, the effective date
 * (default the as-of day), the reason (client catalogue, owner to confirm), the note (required on a past date), the
 * live when line (in force / planned / past-dated), the server's OMS before/after table and warnings from the door's
 * `…/Preview` twin, and the refusal by code. Save posts the same body; the board's queries are refetched.
 */
export default function ActionDialog<B>({
  hook,
  title,
  door,
  dated = true,
  annotated = true,
  defaultDate,
  today,
  dateLabel,
  body: build,
  blocked = false,
  onClose,
  onDone,
  children,
}: ActionDialogProps<B>) {
  const { t, i18n } = useTranslation('hierarchy-board')
  const qc = useQueryClient()
  const [form, setForm] = useState<DatedForm>({ date: dated ? defaultDate : '', reasonCode: '', note: '' })
  const problems = datedProblems(form, today)
  const shared = datedBody(form)
  const body = blocked || problems.note ? null : build(shared)
  const key = body === null ? null : JSON.stringify(body)
  const settled = useDebounced(key, 350)

  const preview = useQuery({
    queryKey: ['organisation', 'preview', door, settled] as const,
    queryFn: () => hierarchyBoardApi.preview(door, JSON.parse(settled as string)),
    enabled: settled !== null && settled === key,
    retry: false,
    staleTime: 30_000,
  })

  const send = useMutation({
    mutationFn: () => hierarchyBoardApi.command(door, body),
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['organisation'] })
      if (result.onSaveFailed) toast.info(t('dialog.onSaveFailed'))
      else if (result.planned) toast.success(t('dialog.donePlanned', { date: fsi(result.effectiveDate.slice(0, 10)) }))
      else toast.success(t('dialog.done'))
      // The change stood, but the server still has something to say (an old seat falling vacant, a shared name, …).
      for (const w of result.warnings ?? []) {
        const k = warningKey(w.code)
        toast.warning(k ? t(k) : serverSide(w.message, i18n.language))
      }
      onDone?.(result)
      onClose()
    },
    onError: (err) => {
      const r = orgRefusal(err)
      if (r.kind === 'refused' && r.stale) void qc.invalidateQueries({ queryKey: ['organisation'] })
    },
  })

  const refusal = send.isError ? orgRefusal(send.error) : null
  const busy = send.isPending
  const go = body !== null && !busy && refusal?.kind !== 'notGranted'
  const when = whenLine(form.date, today)
  const set = (patch: Partial<DatedForm>) => {
    if (send.isError) send.reset()
    setForm((f) => ({ ...f, ...patch }))
  }

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title={title}
      width="40rem"
      dismissable={!busy}
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={busy} data-action-cancel="">
            {t('dialog.cancel')}
          </Button>
          <Button variant="primary" disabled={!go} onClick={() => go && send.mutate()} data-action-save="">
            {busy && <Loader2 className="size-3 animate-spin" aria-hidden />}
            {busy ? t('dialog.saving') : t('dialog.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3" data-action-dialog={hook} data-door={door}>
        {typeof children === 'function' ? children(form) : children}

        {(dated || annotated) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {dated && (
              <Field label={dateLabel ?? t('dialog.date')}>
                <Input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} disabled={busy} data-action-date="" />
              </Field>
            )}
            {annotated && (
              <Field label={t('dialog.reason')} hint={t('dialog.reasonHint')}>
                <Select value={form.reasonCode} onChange={(e) => set({ reasonCode: e.target.value })} disabled={busy} data-action-reason="">
                  <option value="">{t('dialog.reasonNone')}</option>
                  {REASON_CODES.map((c) => (
                    <option key={c} value={c}>
                      {t(`dialog.reasonCode.${c}`)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        )}

        {annotated && (
          <Field
            label={
              <span className="flex items-baseline justify-between gap-2">
                {t('dialog.note')}
                <span className="font-mono font-normal text-muted-foreground tabular-nums">
                  <Ltr>{formatCount(form.note.length, NOTE_MAX)}</Ltr>
                </span>
              </span>
            }
            error={problems.note ? <span data-note-required="">{t('dialog.noteRequired')}</span> : undefined}
          >
            <Textarea value={form.note} onChange={(e) => set({ note: e.target.value })} rows={2} dir="auto" maxLength={NOTE_MAX} disabled={busy} data-action-note="" />
          </Field>
        )}

        <p className={`rounded-md border px-2 py-1.5 text-xs ${dated && when === 'planned' ? 'border-post-border bg-post-050 text-post-800' : dated && when === 'past' ? 'border-attention-border bg-attention-050 text-attention-800' : 'border-border bg-muted text-muted-foreground'}`} data-when={dated ? when : 'undated'}>
          {dated ? (
            <>
              <strong>{t(`dialog.when.${when}Label`)}</strong> {t(`dialog.when.${when}`)}
            </>
          ) : (
            t('dialog.undated')
          )}
        </p>

        {body === null ? (
          <p className="text-xs text-muted-foreground" data-preview-waiting="">
            {t('dialog.preview.waiting')}
          </p>
        ) : preview.isError ? (
          <ErrorBanner className="p-2" title={t('dialog.preview.failed')} message={refusalText(orgRefusal(preview.error), t, i18n.language)} />
        ) : preview.data === undefined || settled !== key ? (
          <p className="text-xs text-muted-foreground" data-preview-loading="">
            {t('dialog.preview.loading')}
          </p>
        ) : (
          <>
            <Warnings warnings={preview.data.warnings} />
            <PreviewTable preview={preview.data} />
          </>
        )}

        <RefusalBanner refusal={refusal} />
      </div>
    </Modal>
  )
}

type T = (key: string) => string

/** A refusal in words: ours for a known code, else the server's side of "English / Arabic", else the fallback. */
function refusalText(r: OrgRefusal, t: T, lang: string): string {
  if (r.kind === 'notGranted') return t('dialog.notGranted')
  if (r.kind === 'failed') return r.message || t('dialog.failed')
  return r.labelKey ? t(r.labelKey) : serverSide(r.message, lang) || t('dialog.failed')
}

function RefusalBanner({ refusal }: { refusal: OrgRefusal | null }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  if (!refusal) return null
  const title = refusal.kind === 'notGranted' ? t('dialog.notGrantedTitle') : t('dialog.refusedTitle')
  return (
    <ErrorBanner className="p-2" title={title} message={refusalText(refusal, t, i18n.language)}>
      {refusal.kind === 'refused' && (
        <span className="flex flex-col gap-0.5 text-xs" data-action-refusal={refusal.code}>
          {/* The server's own sentence carries specifics our words cannot (the clashing cover, the store). */}
          {refusal.labelKey && refusal.message && <bdi>{serverSide(refusal.message, i18n.language)}</bdi>}
          <span className="font-mono">
            <Ltr>{refusal.code}</Ltr>
          </span>
        </span>
      )}
      {refusal.kind !== 'refused' && <span data-action-refusal={refusal.kind} />}
    </ErrorBanner>
  )
}

function Warnings({ warnings }: { warnings: readonly OrgWarning[] }) {
  const { t, i18n } = useTranslation('hierarchy-board')
  if (warnings.length === 0) return null
  return (
    <section className="flex flex-col gap-1 rounded-md border border-attention-border bg-attention-050 p-2 text-xs text-attention-800" data-preview-warnings="">
      <h3 className="font-semibold">{t('dialog.warnings')}</h3>
      <ul className="flex flex-col gap-0.5">
        {warnings.map((w, i) => {
          const k = warningKey(w.code)
          return (
            <li key={`${w.code}-${i}`} data-warning={w.code}>
              {k ? t(k) : <bdi>{serverSide(w.message, i18n.language)}</bdi>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The English and Arabic name fields: the English one Latin and at most 30 characters (shown live), the Arabic one RTL. */
export function NameFields({
  nameEn,
  nameAr,
  onChange,
  disabled = false,
}: {
  nameEn: string
  nameAr: string
  onChange: (patch: { nameEn?: string; nameAr?: string }) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('hierarchy-board')
  const problem = latinNameProblem(nameEn)
  const shown = problem && (problem !== 'required' || nameEn !== '') ? problem : null
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field
        label={
          <span className="flex items-baseline justify-between gap-2">
            {t('dialog.name.en')}
            <span className={`font-mono font-normal tabular-nums ${problem === 'tooLong' ? 'text-danger-800' : 'text-muted-foreground'}`}>
              <Ltr>{formatCount(nameEn.trim().length, NAME_EN_MAX)}</Ltr>
            </span>
          </span>
        }
        error={shown ? <span data-name-problem={shown}>{t(`dialog.name.${shown}`)}</span> : undefined}
      >
        <Input value={nameEn} dir="ltr" lang="en" onChange={(e) => onChange({ nameEn: e.target.value })} disabled={disabled} data-name-en="" />
      </Field>
      <Field label={t('dialog.name.ar')}>
        <Input value={nameAr} dir="rtl" lang="ar" onChange={(e) => onChange({ nameAr: e.target.value })} disabled={disabled} data-name-ar="" />
      </Field>
    </div>
  )
}

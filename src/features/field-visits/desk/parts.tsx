import { useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { attachmentsApi } from '@/core/attachments/api'
import { useFvLang } from '@/core/field-visits/lang'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import { fsi } from '@/core/util/bidi'

export const NS = 'field-visits'

/** The page's language and translator (`?lang=`), fixed to the field visits namespace (shared with the phone, oms 1061). */
export const useDesk = () => useFvLang(NS)
export type DeskT = ReturnType<typeof useDesk>['t']

/**
 * A desktop page's root in its language (oms 1062): `dir` and `lang` on it, the language switch on top. Never wider than
 * the window: everything wraps, nothing scrolls sideways at a till's 1024 px.
 */
export function DeskFrame({ children }: { children: ReactNode }) {
  const { lang, dir, t, setLang } = useDesk()
  return (
    <div dir={dir} lang={lang} className="mx-auto flex w-full min-w-0 max-w-screen-xl flex-col gap-4 break-words" data-fv-desk="">
      <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label={t('lang.label')}>
        {(['en', 'ar'] as const).map((option) => (
          <Chip key={option} on={lang === option} onClick={() => setLang(option)} lang={option} data-fv-lang={option}>
            {t(`lang.${option}`)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  )
}

/** "Switched off on this server" (Access answered 404). */
export function DeskOff() {
  const { t } = useDesk()
  return (
    <p className="rounded-md border border-border p-3 text-sm" data-fv-off="">
      {t('off')}
    </p>
  )
}

export function Spinner() {
  const { t } = useDesk()
  return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label={t('loading')} />
}

export function Failed({ error, title }: { error: unknown; title?: string }) {
  const { t } = useDesk()
  return <ErrorBanner className="p-3" title={title ?? t('failedTitle')} message={apiErrorMessage(error, t('failed'))} />
}

/** A titled block of a page. */
export function Panel({ title, hint, actions, children, ...rest }: { title: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode } & Record<`data-${string}`, string>) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-3" {...rest}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  )
}

/** A score in percent ("82.35%"), or the words "no score". */
export function ScoreText({ value }: { value: number | null | undefined }) {
  const { t } = useDesk()
  if (value === null || value === undefined) return <span className="text-muted-foreground">{t('reads.noScore')}</span>
  return <Ltr>{t('ended.percent', { pct: Number.isInteger(value) ? String(value) : value.toFixed(2) })}</Ltr>
}

/** A server date's day, isolated (`2026-12-08`); '' for none. */
export function Day({ value }: { value: string | null | undefined }) {
  const day = (value ?? '').slice(0, 10)
  return day && !day.startsWith('0001') ? <Ltr>{day}</Ltr> : null
}

/** A visitor level (SUPERVISOR …) in words; an unknown one as sent. */
export function LevelText({ level }: { level: string }) {
  const { t } = useDesk()
  if (!level) return null
  return <span>{t(`level.${level}`, { defaultValue: fsi(level) })}</span>
}

/** "Done by the store" with its note. */
export function StoreDoneBadge() {
  const { t } = useDesk()
  return <StatusBadge sev="go">{t('points.storeDone')}</StatusBadge>
}

/**
 * Opens a stored photo (an open point's "done" photo, a visit's photo) in a new tab: its bytes through
 * `AttachmentWeb/{id}/Content` (the reader's reach is the server's), never in a list.
 */
export function PhotoLink({ attachmentId, label }: { attachmentId: string; label: string }) {
  const { t } = useDesk()
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const open = async () => {
    setBusy(true)
    setError(null)
    // Opened at once on the click (a pop-up blocker allows it), filled when the bytes arrive.
    const tab = window.open('', '_blank')
    try {
      const file = await attachmentsApi.content(attachmentId)
      const url = URL.createObjectURL(file.blob)
      if (tab) tab.location.href = url
      else window.location.assign(url)
    } catch (err) {
      tab?.close()
      setError(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button variant="link" disabled={busy} onClick={() => void open()} data-fv-photo-open={attachmentId}>
        {label}
      </Button>
      {error !== null && <span className="text-xs text-danger-800">{apiErrorMessage(error, t('photo.openFailed'))}</span>}
    </span>
  )
}

import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ExternalLink } from 'lucide-react'
import type { SrReason, SrRequest, SrWait } from '@/core/models/special-requests'
import { requestWaitWords, waitWords } from '@/core/special-requests/lists'
import { labelOf } from '@/core/special-requests/lang'
import { srRequestHref } from '@/core/special-requests/routes'
import Field from '@/core/ui/Field'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { fsi } from '@/core/util/bidi'
import { SR_KEY } from './api'
import { useSr } from './parts'
import { NOTE_MAX } from './form'

/**
 * oms 1048 — the pieces the three lists share (the insurance team's, purchasing's, all requests): a wait in words (overdue
 * is said, the colour only repeats it), a refusal's reason picked from the server's list in the page language, the link
 * that opens one request, and reading every list again after an answer.
 */

/** A wait as words in a badge: "Overdue: 4 days (limit 2)", "Day 1 of 2", "Waiting 9 days". */
export function WaitBadge({ wait }: { wait: Pick<SrWait, 'ageDays' | 'limitDays' | 'overdue'> }) {
  const { t } = useSr()
  const w = waitWords(wait)
  return (
    <span data-sr-wait={w.key}>
      <StatusBadge sev={w.sev}>{t(`wait.${w.key}`, { days: fsi(String(w.days)), limit: fsi(String(w.limit)) })}</StatusBadge>
    </span>
  )
}

/** A request's wait in a list (its own, or its lines'); nothing once closed. */
export function RequestWaitBadge({ request }: { request: Pick<SrRequest, 'state' | 'wait' | 'ageDays' | 'overdue'> }) {
  const { t } = useSr()
  const w = requestWaitWords(request)
  if (!w) return null
  return (
    <span data-sr-wait={w.key}>
      <StatusBadge sev={w.sev}>{t(`wait.${w.key}`, { days: fsi(String(w.days)), limit: fsi(String(w.limit)) })}</StatusBadge>
    </span>
  )
}

/** The refusal's reason, from the server's list in the page's language, and the words OTHER needs. */
export function RefuseFields({
  reasons,
  reason,
  note,
  onReason,
  onNote,
  marker,
}: {
  reasons: readonly SrReason[]
  reason: string
  note: string
  onReason: (code: string) => void
  onNote: (text: string) => void
  marker: string
}) {
  const { t, lang } = useSr()
  const picked = reasons.find((r) => r.code === reason)
  return (
    <div className="flex min-w-0 flex-wrap items-start gap-3">
      <Field label={t('lists.reason')} className="min-w-0 max-w-full">
        <Select value={reason} onChange={(e) => onReason(e.target.value)} className="max-w-full" data-sr-refuse-reason={marker}>
          <option value="">{t('lists.pickReason')}</option>
          {reasons.map((r) => (
            <option key={r.code} value={r.code}>
              {fsi(labelOf(r, lang))}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={picked?.needsNote ? t('lists.noteRequired') : t('lists.noteOptional')} className="min-w-0 flex-1 basis-56">
        <Textarea value={note} onChange={(e) => onNote(e.target.value)} rows={2} maxLength={NOTE_MAX} dir="auto" className="w-full" data-sr-refuse-note={marker} />
      </Field>
    </div>
  )
}

/** Why an answer cannot be sent yet, beside its button. */
export function Block({ block, prefix }: { block: string | null; prefix: string }) {
  const { t } = useSr()
  if (!block) return null
  return (
    <span className="text-xs text-muted-foreground" data-sr-block={block}>
      {t(`${prefix}.${block}`)}
    </span>
  )
}

/** Opens one request (web 1047's page), in the page language. */
export function OpenRequest({ requestId, children }: { requestId: string; children?: ReactNode }) {
  const { t, lang } = useSr()
  return (
    <Link to={srRequestHref(requestId, lang)} className="inline-flex items-center gap-1 text-sm text-primary underline-offset-2 hover:underline" data-sr-open={requestId}>
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
      {children ?? t('lists.open')}
    </Link>
  )
}

/** After an answer: the request as the server read it, and every list read again (each answer moves a request between them). */
export function useListsSettled() {
  const queryClient = useQueryClient()
  return (next: SrRequest) => {
    queryClient.setQueryData([...SR_KEY, 'request', next.requestId], next)
    void queryClient.invalidateQueries({ queryKey: [...SR_KEY, 'list'] })
  }
}

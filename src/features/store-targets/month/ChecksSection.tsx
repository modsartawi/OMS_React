import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Check, Loader2 } from 'lucide-react'
import { ST_ACCEPT_NOTE_MAX, type StWarning } from '@/core/models/store-target-months'
import { minuteOf } from '@/core/store-targets/requests'
import { stStoreMonthHref } from '@/core/store-targets/routes'
import Button from '@/core/ui/Button'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { notify } from '@/core/services/notify'
import { fsi } from '@/core/util/bidi'
import { SM_KEY, SM_KEYS, smApi } from './api'
import { Failed, Spinner, useSm } from './parts'

/** An accept's note: required, at most the server's width. */
export const acceptBlock = (note: string): 'note' | 'tooLong' | null =>
  note.trim().length === 0 ? 'note' : note.trim().length > ST_ACCEPT_NOTE_MAX ? 'tooLong' : null

/** The warnings grouped by check, in the order the server sent them. */
export function byCheck(warnings: readonly StWarning[]): [string, StWarning[]][] {
  const groups = new Map<string, StWarning[]>()
  for (const w of warnings) groups.set(w.code, [...(groups.get(w.code) ?? []), w])
  return [...groups]
}

/**
 * The draft's checks (BackOffice 4976): every warning by check, each store with the server's words; an accepted one with its
 * note, who and when. The owner accepts a check's warnings with a note — the ones ticked, or every open one of the check.
 */
export function ChecksSection({ month, canAccept }: { month: string; canAccept: boolean }) {
  const { t } = useSm()
  const checks = useQuery({ queryKey: SM_KEYS.checks(month), queryFn: () => smApi.checks(month), retry: false })
  if (checks.isError) return <Failed error={checks.error} />
  if (checks.data === undefined) return <Spinner />
  if (checks.data === null) return null
  const c = checks.data
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-sm-checks={c.unaccepted}>
      <h2 className="text-sm font-semibold">{t('checks.title')}</h2>
      <p className="text-xs text-muted-foreground">
        {c.warnings.length === 0
          ? t('checks.none')
          : t('checks.count', { n: fsi(String(c.warnings.length)), open: fsi(String(c.unaccepted)), tolerance: fsi(c.tolerance.toFixed(3)) })}
      </p>
      {byCheck(c.warnings).map(([code, warnings]) => (
        // Keyed by the month and the draft's upload: a tick or a note never carries to another month or a new file.
        <CheckGroup key={`${month}:${c.loads}:${code}`} month={month} code={code} warnings={warnings} canAccept={canAccept} />
      ))}
    </section>
  )
}

function CheckGroup({ month, code, warnings, canAccept }: { month: string; code: string; warnings: StWarning[]; canAccept: boolean }) {
  const { t, lang } = useSm()
  const [ticked, setTicked] = useState<string[]>([])
  const [note, setNote] = useState('')
  const sending = useRef(false)
  const queryClient = useQueryClient()
  const open = warnings.filter((w) => !w.accepted)
  const accept = useMutation({
    mutationFn: (v: { month: string; stores: string[]; note: string }) => smApi.accept(v.month, { code, stores: v.stores, note: v.note }),
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next, v) => {
      notify.success(t('checks.accepted'))
      setTicked([])
      setNote('')
      queryClient.setQueryData(SM_KEYS.checks(v.month), next)
      void queryClient.invalidateQueries({ queryKey: [...SM_KEY, 'month', v.month] })
    },
  })
  const block = acceptBlock(note)
  const toggle = (store: string) => setTicked((s) => (s.includes(store) ? s.filter((x) => x !== store) : [...s, store]))
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-t border-border pt-2" data-sm-check={code}>
      <h3 className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm font-medium">
        <span>{t(`checks.code.${code}`, { defaultValue: code })}</span>
        <StatusBadge sev={open.length > 0 ? 'warn' : 'ok'}>{t('checks.groupCount', { open: fsi(String(open.length)), n: fsi(String(warnings.length)) })}</StatusBadge>
      </h3>
      <ul className="flex min-w-0 flex-col gap-1">
        {warnings.map((w, i) => (
          <li key={`${w.storeCode}:${i}`} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm" data-sm-warning={`${w.code}:${w.storeCode}`} data-sm-accepted={w.accepted}>
            {canAccept && !w.accepted && w.storeCode && (
              <input type="checkbox" checked={ticked.includes(w.storeCode)} onChange={() => toggle(w.storeCode)} aria-label={t('checks.tick', { store: fsi(w.storeCode) })} />
            )}
            {w.storeCode && (
              <Link to={stStoreMonthHref({ store: w.storeCode, month }, lang)} className="font-mono text-xs text-primary hover:underline">
                <Ltr>{w.storeCode}</Ltr>
              </Link>
            )}
            <span className="min-w-0 break-words">
              <bdi>{w.message}</bdi>
            </span>
            {w.accepted && (
              <span className="min-w-0 break-words text-xs text-muted-foreground" data-sm-accept-note="">
                {t('checks.acceptedBy', { user: fsi(w.acceptedBy) })} <Ltr>{minuteOf(w.acceptedTime)}</Ltr> · <bdi>{w.note}</bdi>
              </span>
            )}
          </li>
        ))}
      </ul>
      {canAccept && open.length > 0 && (
        <div className="flex min-w-0 flex-col gap-1.5">
          <Field label={t('checks.note')} hint={ticked.length > 0 ? t('checks.acceptTicked', { n: fsi(String(ticked.length)) }) : t('checks.acceptAll', { n: fsi(String(open.length)) })} className="min-w-0">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={ST_ACCEPT_NOTE_MAX} dir="auto" className="w-full" data-sm-accept-note-input={code} />
          </Field>
          {accept.isError && <Failed error={accept.error} />}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {block && (
              <span className="text-xs text-muted-foreground" data-sm-block={block}>
                {t(`checks.block.${block}`)}
              </span>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                if (sending.current) return
                sending.current = true
                accept.mutate({ month, stores: ticked, note: note.trim() })
              }}
              disabled={block !== null || accept.isPending}
              data-sm-accept={code}
            >
              {accept.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
              {t('checks.accept')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

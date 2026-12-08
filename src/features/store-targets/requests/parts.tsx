import { useRef, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Check, Loader2, PencilLine, X } from 'lucide-react'
import { ApiError, apiErrorMessage } from '@/core/api'
import { ST_NOTE_MAX, type StAccess, type StRequest } from '@/core/models/store-targets'
import { useStLang } from '@/core/store-targets/lang'
import {
  closingWords,
  dayOf,
  minuteOf,
  noteBlock,
  personName,
  requestReasonName,
  stepsOf,
  whereItStands,
  type StStep,
} from '@/core/store-targets/requests'
import { ST_CORRECTION_PAGE_BUILT, stCorrectionHref, stRequestHref } from '@/core/store-targets/routes'
import type { Severity } from '@/core/ui/severity'
import Button from '@/core/ui/Button'
import Chip from '@/core/ui/Chip'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { buttonClass } from '@/core/ui/control-classes'
import { notify } from '@/core/services/notify'
import { formatRange, fsi } from '@/core/util/bidi'
import { ST_KEY, ST_KEYS, stApi } from './api'

export const NS = 'store-targets'

/** The page's language and translator (`?lang=`), fixed to this namespace. */
export const useSt = () => useStLang(NS)

/** The reader's access answer; a 404 means the server's switch is off. */
export function useStAccess() {
  const access = useQuery({ queryKey: ST_KEYS.access, queryFn: stApi.reach, retry: false, staleTime: 60_000 })
  const off = access.error instanceof ApiError && access.error.statusCode === 404
  return { access, off }
}

/** The page's root in its language: `dir` and `lang` on it, the language switch on top. Never wider than the screen. */
export function StFrame({ children }: { children: ReactNode }) {
  const { lang, dir, t, setLang } = useSt()
  return (
    <div dir={dir} lang={lang} className="flex w-full min-w-0 max-w-5xl flex-col gap-3" data-st-page="">
      <div className="flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label={t('lang.label')}>
        {(['en', 'ar'] as const).map((option) => (
          <Chip key={option} on={lang === option} onClick={() => setLang(option)} lang={option} data-st-lang={option}>
            {t(`lang.${option}`)}
          </Chip>
        ))}
      </div>
      {children}
    </div>
  )
}

/**
 * The reader's access before a page's body: `gate` is what to show instead (switched off, failed, loading), or null with
 * `access` read.
 */
export function useAccessGate(): { gate: ReactNode; access: StAccess | undefined } {
  const { t } = useSt()
  const { access, off } = useStAccess()
  if (off)
    return {
      gate: (
        <p className="rounded-md border border-border p-2.5 text-sm" data-st-off="">
          {t('off')}
        </p>
      ),
      access: undefined,
    }
  if (access.isError)
    return { gate: <ErrorBanner className="p-2.5" title={t('failedTitle')} message={apiErrorMessage(access.error, t('failed'))} />, access: undefined }
  if (!access.data) return { gate: <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />, access: undefined }
  return { gate: null, access: access.data }
}

export const Spinner = () => {
  const { t } = useSt()
  return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label={t('loading')} />
}

const STATE_SEV: Record<string, Severity> = { Draft: 'mute', Waiting: 'warn', WithOwner: 'go', Refused: 'bad', Declined: 'bad', Answered: 'ok' }

/** The request's state as a badge. */
export function StateBadge({ state }: { state: string }) {
  const { t } = useSt()
  const known = state in STATE_SEV
  return (
    <span data-st-state={known ? state : 'unknown'}>
      <StatusBadge sev={STATE_SEV[state] ?? 'mute'}>{t(`state.${known ? state : 'unknown'}`)}</StatusBadge>
    </span>
  )
}

/** A level's words (`OPS_SUPERVISOR` → "Supervisor"), its code when the page does not know it. */
export function useLevelName() {
  const { t } = useSt()
  return (level: string) => t(`level.${level}`, { defaultValue: level })
}

/** Where the request stands and who has it now: the level and its people (or nobody seated), the owner, or its end. */
export function WhereItStands({ request }: { request: StRequest }) {
  const { t, lang } = useSt()
  const levelName = useLevelName()
  const w = whereItStands(request)
  return (
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm" data-st-stands={w.key}>
      <span>{t(`stands.${w.key}`, { level: fsi(levelName(w.level)) })}</span>
      {w.key === 'waiting' &&
        (w.people.length === 0 ? (
          <span className="text-xs text-muted-foreground" data-st-nobody="">
            {t('stands.nobody')}
          </span>
        ) : (
          <span className="min-w-0 break-words text-xs text-muted-foreground" data-st-who="">
            {t('stands.with')}{' '}
            {w.people.map((p, i) => (
              <span key={p.employeeNumber || i}>
                {i > 0 && t('stands.sep')}
                <bdi>{personName(p, lang)}</bdi>
              </span>
            ))}
          </span>
        ))}
    </span>
  )
}

/** The request's facts: store, month, period, reason (retired said so), the store's note. */
export function RequestFacts({ request, showStore = true }: { request: StRequest; showStore?: boolean }) {
  const { t, lang } = useSt()
  return (
    <div className="flex min-w-0 flex-col gap-1 text-sm">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        {showStore && (
          <span data-st-store={request.store}>
            <span className="text-xs text-muted-foreground">{t('request.store')} </span>
            <Ltr>{request.store}</Ltr>
          </span>
        )}
        <span>
          <span className="text-xs text-muted-foreground">{t('request.month')} </span>
          <Ltr>{request.month}</Ltr>
        </span>
        <span>
          <span className="text-xs text-muted-foreground">{t('request.period')} </span>
          <Ltr>{formatRange(dayOf(request.from), dayOf(request.to))}</Ltr>
        </span>
      </div>
      <span className="min-w-0 break-words">
        <span className="text-xs text-muted-foreground">{t('request.reason')} </span>
        <bdi>{requestReasonName(request, lang)}</bdi>
        {request.reasonNeedsFile && <span className="ms-2 text-xs text-muted-foreground">{t('request.needsFile')}</span>}
        {request.reasonRetired && <span className="ms-2 text-xs text-muted-foreground">{t('request.retired')}</span>}
      </span>
      {request.note && (
        <p className="break-words">
          <span className="text-xs text-muted-foreground">{t('request.note')} </span>
          <bdi>{request.note}</bdi>
        </p>
      )}
    </div>
  )
}

const STEP_SEV: Record<StStep['status'], Severity> = {
  pending: 'mute',
  sent: 'go',
  waiting: 'warn',
  done: 'ok',
  refused: 'bad',
  skipped: 'mute',
  answered: 'ok',
  declined: 'bad',
  unknown: 'mute',
}

/** The request's steps in order, each with its state, who decided it and when, and its note. */
export function Steps({ request }: { request: StRequest }) {
  const { t, lang } = useSt()
  const levelName = useLevelName()
  const steps = stepsOf(request)
  return (
    <section className="flex min-w-0 flex-col gap-2" data-st-steps="">
      <h2 className="text-sm font-semibold">{t('steps.title')}</h2>
      <ol className="flex min-w-0 flex-col gap-1.5 border-s border-border ps-3">
        {steps.map((s, i) => (
          <li key={i} className="flex min-w-0 flex-col gap-0.5 text-sm" data-st-step={s.kind === 'level' ? s.level : s.kind} data-st-step-status={s.status}>
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-medium">{s.kind === 'level' ? levelName(s.level) : t(`steps.${s.kind}`)}</span>
              <StatusBadge sev={STEP_SEV[s.status]}>{t(`steps.status.${s.status}`)}</StatusBadge>
              {s.by && <span className="text-xs text-muted-foreground" data-st-step-by="">{t('steps.by', { user: fsi(s.by) })}</span>}
              {s.time && (
                <span className="text-xs text-muted-foreground" data-st-step-time="">
                  <Ltr>{minuteOf(s.time)}</Ltr>
                </span>
              )}
              {s.status === 'waiting' && s.kind === 'level' && (
                <span className="min-w-0 break-words text-xs text-muted-foreground" data-st-step-who="">
                  {s.waitingFor.length === 0 ? t('stands.nobody') : <>{t('stands.with')} <bdi>{s.waitingFor.map((p) => personName(p, lang)).join(t('stands.sep'))}</bdi></>}
                </span>
              )}
            </span>
            {s.note && (
              <span className="break-words text-xs" data-st-step-note="">
                <bdi>{s.note}</bdi>
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

/** How a closed request ended, for the store: the refusal's note with who and when, or the owner's reason / answer. */
export function ClosingNote({ request }: { request: StRequest }) {
  const { t } = useSt()
  const levelName = useLevelName()
  const end = closingWords(request)
  if (!end) return null
  return (
    <section
      className={'flex min-w-0 flex-col gap-1 rounded-lg border p-3 ' + (end.kind === 'answered' ? 'border-border' : 'border-danger-border bg-danger-050')}
      data-st-closing={end.kind}
    >
      <h2 className="text-sm font-semibold">{t(`closing.${end.kind}`, { level: fsi(end.level ? levelName(end.level) : '') })}</h2>
      {end.note ? (
        <p className="break-words text-sm" data-st-closing-note="">
          <bdi>{end.note}</bdi>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t('closing.noNote')}</p>
      )}
      {(end.by || end.time) && (
        <p className="text-xs text-muted-foreground">
          {end.by && t('steps.by', { user: fsi(end.by) })} {end.time && <Ltr>{minuteOf(end.time)}</Ltr>}
        </p>
      )}
    </section>
  )
}

/** A door's refusal, in the server's words (it names what is missing: the file, the note, the step not yours). */
export function RefusalBanner({ error, titleKey }: { error: unknown; titleKey: string }) {
  const { t } = useSt()
  return <ErrorBanner className="p-2.5" title={t(titleKey)} message={apiErrorMessage(error, t('failed'))} />
}

/** After a door answers: the request as the server read it after the change, and every list read again. */
export function useSettled() {
  const queryClient = useQueryClient()
  return (next: StRequest) => {
    queryClient.setQueryData(ST_KEYS.one(next.requestId), next)
    void queryClient.invalidateQueries({ queryKey: [...ST_KEY, 'list'] })
  }
}

/** One mutation per act; `sending` is the double-click guard, shared by every act of one form so two never fire together. */
function useAct(act: (note: string) => Promise<StRequest>, sentKey: string, onDone: () => void, sending: { current: boolean }) {
  const { t } = useSt()
  const settled = useSettled()
  const m = useMutation({
    mutationFn: act,
    onSettled: () => {
      sending.current = false
    },
    onSuccess: (next) => {
      notify.success(t(sentKey))
      onDone()
      settled(next)
    },
  })
  const fire = (note: string) => {
    if (sending.current) return
    sending.current = true
    m.mutate(note)
  }
  return { m, fire }
}

/**
 * Approve or refuse the step owed to the reader (the supervisor, the area manager). Drawn only when `offeredActions` says
 * `decide` — never for a store outside the reader's reach. A refusal needs its note; the approval's is optional.
 */
export function DecisionForm({ request }: { request: StRequest }) {
  const { t } = useSt()
  const levelName = useLevelName()
  const [note, setNote] = useState('')
  const sending = useRef(false)
  const approve = useAct((n) => stApi.approve(request.requestId, n), 'decide.approved', () => setNote(''), sending)
  const refuse = useAct((n) => stApi.refuse(request.requestId, n), 'decide.refused', () => setNote(''), sending)
  // The banner shows the refusal of the act fired last: firing one forgets the other's.
  const fireApprove = (n: string) => {
    refuse.m.reset()
    approve.fire(n)
  }
  const fireRefuse = (n: string) => {
    approve.m.reset()
    refuse.fire(n)
  }
  const refuseBlock = noteBlock(note, true)
  const approveBlock = noteBlock(note, false)
  const busy = approve.m.isPending || refuse.m.isPending
  const error = approve.m.error ?? refuse.m.error
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-attention-border p-3" data-st-decide={request.requestId}>
      <h2 className="text-sm font-semibold">{t('decide.title', { level: fsi(levelName(request.stepLevel)) })}</h2>
      <Field label={t('decide.note')} hint={t('decide.noteHint')} className="min-w-0">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={ST_NOTE_MAX} dir="auto" className="w-full" data-st-decide-note="" />
      </Field>
      {error && <RefusalBanner error={error} titleKey="decide.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {refuseBlock && (
          <span className="text-xs text-muted-foreground" data-st-block={refuseBlock}>
            {t(`decide.block.${refuseBlock}`)}
          </span>
        )}
        <Button variant="danger-outlined" onClick={() => fireRefuse(note.trim())} disabled={refuseBlock !== null || busy} data-st-refuse="">
          {refuse.m.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
          {t('decide.refuse')}
        </Button>
        <Button onClick={() => fireApprove(note.trim())} disabled={approveBlock !== null || busy} data-st-approve="">
          {approve.m.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
          {t('decide.approve')}
        </Button>
      </div>
    </section>
  )
}

/**
 * The target owner's answer to a request every step approved: decline it with a reason, or answer it with a correction of
 * the store's month (web 1063's correction page; until it exists the page says so — the hook is `ST_CORRECTION_PAGE_BUILT`).
 */
export function AnswerForm({ request }: { request: StRequest }) {
  const { t, lang } = useSt()
  const [note, setNote] = useState('')
  const sending = useRef(false)
  const decline = useAct((n) => stApi.decline(request.requestId, n), 'answer.declined', () => setNote(''), sending)
  const block = noteBlock(note, true)
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-attention-border p-3" data-st-answer={request.requestId}>
      <h2 className="text-sm font-semibold">{t('answer.title')}</h2>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {ST_CORRECTION_PAGE_BUILT ? (
          <Link to={stCorrectionHref(request, lang)} className={buttonClass('primary')} data-st-correct="">
            <PencilLine className="h-3.5 w-3.5" aria-hidden />
            {t('answer.correct')}
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground" data-st-correct-later="">
            {t('answer.correctLater')}
          </span>
        )}
      </div>
      <Field label={t('answer.reason')} hint={t('answer.reasonHint')} className="min-w-0">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={ST_NOTE_MAX} dir="auto" className="w-full" data-st-decline-note="" />
      </Field>
      {decline.m.isError && <RefusalBanner error={decline.m.error} titleKey="answer.refusedTitle" />}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {block && (
          <span className="text-xs text-muted-foreground" data-st-block={block}>
            {t(`answer.block.${block}`)}
          </span>
        )}
        <Button variant="danger-outlined" onClick={() => decline.fire(note.trim())} disabled={block !== null || decline.m.isPending} data-st-decline="">
          {decline.m.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
          {t('answer.decline')}
        </Button>
      </div>
    </section>
  )
}

/** One request as a card: state, facts, where it stands and who has it; the head opens its page. `children`: its acts. */
export function RequestCard({ request, showStore, children }: { request: StRequest; showStore: boolean; children?: ReactNode }) {
  const { t, lang } = useSt()
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3" data-st-request={request.requestId}>
      <Link to={stRequestHref(request.requestId, lang)} className="flex min-w-0 flex-col gap-1.5" aria-label={t('list.openOne', { store: fsi(request.store), month: fsi(request.month), state: t(`state.${request.state}`, { defaultValue: request.state }) })}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StateBadge state={request.state} />
          <span className="text-xs text-muted-foreground">{t('list.raised', { date: fsi(dayOf(request.raisedTime)), user: fsi(request.raisedBy) })}</span>
        </div>
        <RequestFacts request={request} showStore={showStore} />
        <WhereItStands request={request} />
      </Link>
      {children}
    </li>
  )
}

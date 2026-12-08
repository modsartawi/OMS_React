import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, Loader2, Minus, Plus, RotateCw } from 'lucide-react'
import { apiErrorMessage } from '@/core/api'
import { canVisitStores } from '@/core/field-visits/access'
import { sectionNameOf, wordingOf } from '@/core/field-visits/lang'
import { fvStartHref } from '@/core/field-visits/routes'
import {
  answerBlock,
  canEdit,
  dayOf,
  endCheck,
  itemsOf,
  leaveBlockers,
  localDay,
  openPointsOf,
  progressOf,
  stepsOf,
  stepIndexOf,
  stepKeyOf,
  type FvDraft,
  type FvEndCheck,
  type FvStep,
} from '@/core/field-visits/visit'
import { FV_STAFF_JOBS, FV_STAFF_MAX, type FvItem, type FvOpenPoint, type FvVisit } from '@/core/models/field-visits'
import ErrorBanner from '@/core/ui/ErrorBanner'
import Field from '@/core/ui/Field'
import Ltr from '@/core/ui/Ltr'
import ScreenGate from '@/core/ui/ScreenGate'
import Select from '@/core/ui/Select'
import StatusBadge from '@/core/ui/StatusBadge'
import Textarea from '@/core/ui/Textarea'
import { formatCount, fsi } from '@/core/util/bidi'
import { mintRequestId } from '@/core/util/request-id'
import { FV_KEYS, fvApi } from './api'
import { FvFrame, FvOff, ItemCard, NS, PhotoButton, ThumbButton, useFv, useFvAccess } from './parts'
import { preparePhoto } from '@/core/field-visits/photo'
import { pendingChange, pendingOf, refusedOf, unsavedOf, waitingAnswers, type FvEntry, type FvQueue } from './save-queue'
import { useSaveQueue } from './use-save-queue'

/** The widths on the server (`FvVisit.Widths`). */
const OBJECTIVE_MAX = 400
const NOTES_MAX = 1000

/**
 * Field visits — one visit on a phone (oms 1061, BackOffice spec 4966 / 4967, 4969, 4970): the store's open points first
 * (each closed by a 5, kept by anything lower), then the checklist one section per screen, then staff present, objective,
 * notes and 'End visit' — which names what is still unanswered before it shows the score. Every tap is saved at once
 * (`./use-save-queue`); a failed save is shown and retried. A visit of an earlier day is read only.
 */
export default function VisitPage() {
  const { t } = useFv()
  return (
    <FvFrame>
      <ScreenGate can={canVisitStores} ns={NS} t={(k) => t(k)} title={t('visit.title')} subtitle={t('visit.subtitle')}>
        <VisitLoader />
      </ScreenGate>
    </FvFrame>
  )
}

function VisitLoader() {
  const { t } = useFv()
  const { visitId = '' } = useParams()
  const { off } = useFvAccess()
  const visit = useQuery({ queryKey: FV_KEYS.visit(visitId), queryFn: () => fvApi.get(visitId), retry: false })
  if (off) return <FvOff />
  if (visit.isError) return <ErrorBanner className="p-3" title={t('failedTitle')} message={apiErrorMessage(visit.error, t('failed'))} />
  if (!visit.data) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label={t('loading')} />
  return <Visit key={visitId} visit={visit.data} />
}

const same = (a: FvDraft, b: FvDraft) => a.score === b.score && a.finding.trim() === b.finding.trim()

function Visit({ visit }: { visit: FvVisit }) {
  const { t, lang } = useFv()
  const queryClient = useQueryClient()
  const today = localDay(new Date())
  const editable = canEdit(visit, today)
  // A read-only visit sends nothing: what a reload kept for it is dropped, not refused again.
  const { queue, enqueue, retryNow, dismiss } = useSaveQueue(visit.visitId, editable)
  const [drafts, setDrafts] = useState<Record<string, FvDraft>>({})
  const [flagged, setFlagged] = useState<string[]>([])
  const [photoError, setPhotoError] = useState('')
  const [browsing, setBrowsing] = useState(false)
  const [params, setParams] = useSearchParams()

  const waiting = waitingAnswers(queue)
  const steps = useMemo(() => stepsOf(visit), [visit])
  const stepIndex = stepIndexOf(visit, steps, params.get('step'))
  const step = steps[stepIndex]
  const items = useMemo(() => itemsOf(visit), [visit])
  const byKey = useMemo(() => new Map(items.map((i) => [i.itemKey, i])), [items])

  const serverOf = (item: FvItem): FvDraft => ({ score: item.score, finding: item.finding })
  const savedOf = (item: FvItem): FvDraft => waiting[item.itemKey] ?? serverOf(item)
  const shownOf = (item: FvItem): FvDraft => drafts[item.itemKey] ?? savedOf(item)
  const setDraft = (key: string, d: FvDraft | null) =>
    setDrafts((all) => {
      const next = { ...all }
      if (d) next[key] = d
      else delete next[key]
      return next
    })

  const save = (item: FvItem, d: FvDraft) => {
    if (!same(d, savedOf(item))) enqueue({ kind: 'answer', itemKey: item.itemKey, score: d.score, finding: d.finding.trim() })
  }
  const onScore = (item: FvItem, score: number) => {
    if (!editable) return
    if (score >= item.maxScore) {
      setDraft(item.itemKey, null)
      save(item, { score, finding: '' })
      return
    }
    const d = { score, finding: shownOf(item).finding }
    setDraft(item.itemKey, d)
    if (!answerBlock(d, item.maxScore)) save(item, d)
  }
  const onFinding = (item: FvItem, finding: string) => setDraft(item.itemKey, { score: shownOf(item).score, finding })
  const onFindingDone = (item: FvItem) => {
    const d = drafts[item.itemKey]
    if (d && !answerBlock(d, item.maxScore)) save(item, d)
  }
  const onClear = (item: FvItem) => {
    setDraft(item.itemKey, null)
    save(item, { score: null, finding: '' })
  }
  const onPhoto = async (itemKey: string, file: File) => {
    setPhotoError('')
    const photo = await preparePhoto(file)
    if (!photo.ok) {
      setPhotoError(t(`photo.refused.${photo.refusal}`))
      return
    }
    enqueue({ kind: 'photo', itemKey, clientRequestId: mintRequestId(), file: photo.blob, fileName: photo.fileName })
  }
  /** Every draft ready to go is queued (a finding typed but not yet left). */
  const flush = (of: FvItem[]) => {
    for (const item of of) {
      const d = drafts[item.itemKey]
      if (d && !answerBlock(d, item.maxScore)) save(item, d)
    }
  }

  const stepItems = (s: FvStep): FvItem[] =>
    s.kind === 'section'
      ? visit.sections[s.index]?.items ?? []
      : s.kind === 'points'
        ? openPointsOf(visit).flatMap((p) => byKey.get(p.itemKey) ?? [])
        : []

  const goTo = (index: number) => {
    const here = stepItems(step)
    const blockers = editable ? leaveBlockers(here, drafts) : []
    if (blockers.length > 0 && index !== stepIndex) {
      setFlagged(blockers.map((i) => i.itemKey))
      document.querySelector(`[data-fv-item="${CSS.escape(blockers[0].itemKey)}"]`)?.scrollIntoView({ block: 'center' })
      return
    }
    flush(here)
    setFlagged([])
    const next = new URLSearchParams(params)
    next.set('step', stepKeyOf(visit, steps[index]))
    setParams(next, { replace: true })
    window.scrollTo(0, 0)
  }
  const goToItem = (itemKey: string) => {
    const index = steps.findIndex((s) => s.kind === 'section' && visit.sections[s.index]?.items.some((i) => i.itemKey === itemKey))
    if (index >= 0) goTo(index)
  }

  const end = useMutation({
    mutationFn: (notes: string) => fvApi.end(visit.visitId, notes),
    onSuccess: (ended) => {
      queryClient.setQueryData(FV_KEYS.visit(ended.visitId), ended)
      void queryClient.invalidateQueries({ queryKey: FV_KEYS.stores })
      setBrowsing(false)
      window.scrollTo(0, 0)
    },
  })

  const photosOf = (itemKey: string) => (visit.photos ?? []).filter((p) => p.itemKey === itemKey).length
  const waitingPhotosOf = (itemKey: string) =>
    unsavedOf(queue).filter((e) => e.change.kind === 'photo' && e.change.itemKey === itemKey && e.state !== 'refused').length

  const card = (item: FvItem) => (
    <ItemCard
      key={item.itemKey}
      visit={visit}
      item={item}
      shown={shownOf(item)}
      editable={editable}
      flagged={flagged.includes(item.itemKey)}
      photos={photosOf(item.itemKey)}
      waitingPhotos={waitingPhotosOf(item.itemKey)}
      onScore={(s) => onScore(item, s)}
      onFinding={(f) => onFinding(item, f)}
      onFindingDone={() => onFindingDone(item)}
      onClear={() => onClear(item)}
      onPhoto={(file) => void onPhoto(item.itemKey, file)}
    />
  )

  if (visit.state === 'Ended' && !browsing)
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <SavePanel entries={unsavedOf(queue)} items={byKey} onRetry={retryNow} onDismiss={dismiss} />
        <EndedScreen visit={visit} editable={editable} today={today} onBrowse={() => setBrowsing(true)} />
      </div>
    )

  const progress = progressOf(visit, { ...waiting, ...drafts })
  return (
    <div className="flex min-w-0 flex-col gap-3" data-fv-visit="">
      <VisitHeader visit={visit} answered={progress.answered} total={progress.total} />
      {!editable && <ReadOnly visit={visit} today={today} />}
      <SavePanel entries={unsavedOf(queue)} items={byKey} onRetry={retryNow} onDismiss={dismiss} />
      {photoError && <ErrorBanner className="p-3" title={t('photo.refusedTitle')} message={photoError} />}

      <div className="flex flex-wrap items-end gap-2">
        <Field label={t('nav.goTo')} className="min-w-0 flex-1">
          <Select value={String(stepIndex)} onChange={(e) => goTo(Number(e.target.value))} className="h-11 w-full max-w-full" data-fv-goto="">
            {steps.map((s, i) => (
              <option key={i} value={i}>
                {stepTitle(s, visit, lang, t)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {flagged.some((k) => drafts[k] && byKey.get(k) && answerBlock(drafts[k], byKey.get(k)!.maxScore)) && (
        <div data-fv-blocked="">
          <ErrorBanner className="p-3" title={t('nav.blockedTitle')} message={t('nav.blocked')} />
        </div>
      )}

      {step.kind === 'points' && (
        <section className="flex flex-col gap-3" data-fv-points="">
          <h2 className="text-base font-semibold">{t('points.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('points.hint')}</p>
          {openPointsOf(visit).map((p) => (
            <PointBlock key={p.pointId} point={p}>
              {byKey.get(p.itemKey) ? card(byKey.get(p.itemKey)!) : <p className="text-sm text-muted-foreground">{t('points.notOnChecklist')}</p>}
            </PointBlock>
          ))}
        </section>
      )}

      {step.kind === 'section' && (
        <section className="flex flex-col gap-3" data-fv-section={visit.sections[step.index].sectionKey}>
          <h2 className="text-base font-semibold">
            <bdi>{sectionNameOf(visit.sections[step.index], lang)}</bdi>
          </h2>
          {visit.sections[step.index].items.map(card)}
        </section>
      )}

      {step.kind === 'last' && (
        <LastScreen
          visit={visit}
          editable={editable}
          queue={queue}
          enqueue={enqueue}
          photos={photosOf('')}
          waitingPhotos={waitingPhotosOf('')}
          onPhoto={(file) => void onPhoto('', file)}
          check={endCheck(visit, waiting, drafts, pendingOf(queue).length)}
          onAsk={() => flush(items)}
          onGoToItem={goToItem}
          end={end}
        />
      )}

      <nav className="sticky bottom-0 z-10 flex gap-2 border-t border-border bg-background py-2" aria-label={t('nav.label')}>
        <ThumbButton variant="secondary" className="flex-1" disabled={stepIndex === 0} onClick={() => goTo(stepIndex - 1)} data-fv-back="">
          <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          {t('nav.back')}
        </ThumbButton>
        {stepIndex < steps.length - 1 ? (
          <ThumbButton className="flex-1" onClick={() => goTo(stepIndex + 1)} data-fv-next="">
            {t('nav.next')}
            <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          </ThumbButton>
        ) : visit.state === 'Ended' ? (
          <ThumbButton className="flex-1" onClick={() => setBrowsing(false)} data-fv-score-back="">
            {t('nav.score')}
          </ThumbButton>
        ) : null}
      </nav>
    </div>
  )
}

function stepTitle(s: FvStep, visit: FvVisit, lang: 'en' | 'ar', t: (k: string, o?: Record<string, unknown>) => string): string {
  if (s.kind === 'points') return t('points.title')
  if (s.kind === 'last') return t('last.title')
  const section = visit.sections[s.index]
  return t('nav.section', { n: fsi(String(s.index + 1)), of: fsi(String(visit.sections.length)), name: fsi(sectionNameOf(section, lang)) })
}

/** The store, the day and the progress bar. */
function VisitHeader({ visit, answered, total }: { visit: FvVisit; answered: number; total: number }) {
  const { t } = useFv()
  const pct = total === 0 ? 0 : Math.round((answered * 100) / total)
  return (
    <header className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3" data-fv-header="">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-base font-semibold">
          <Ltr>{visit.store}</Ltr>
        </span>
        <span className="text-xs text-muted-foreground">
          <Ltr>{dayOf(visit.visitDay)}</Ltr>
        </span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label={t('progress.label')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answered}
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-muted-foreground" data-fv-progress="">
        {t('progress.answered')} <Ltr>{formatCount(answered, total)}</Ltr>
      </span>
    </header>
  )
}

/** Why the visit is read only: an earlier day, closed by the midnight close, or not the reader's to change. */
function ReadOnly({ visit, today }: { visit: FvVisit; today: string }) {
  const { t } = useFv()
  const key = dayOf(visit.visitDay) !== today ? 'earlierDay' : visit.closedBySystem ? 'system' : 'cannot'
  return (
    <p className="rounded-md border border-border bg-muted p-3 text-sm" data-fv-readonly={key}>
      {t(`readOnly.${key}`, { day: fsi(dayOf(visit.visitDay)) })}
    </p>
  )
}

/** What is not saved yet: waiting or failed (retried by itself, or now), and what the server refused, in its words. */
function SavePanel({
  entries,
  items,
  onRetry,
  onDismiss,
}: {
  entries: FvEntry[]
  items: Map<string, FvItem>
  onRetry: () => void
  onDismiss: (key: string) => void
}) {
  const { t, lang } = useFv()
  if (entries.length === 0) return null
  const label = (e: FvEntry) =>
    e.change.kind === 'answer'
      ? items.get(e.change.itemKey)
        ? wordingOf(items.get(e.change.itemKey)!, lang)
        : e.change.itemKey
      : t(`save.${e.change.kind}`)
  const pending = entries.filter((e) => e.state !== 'refused')
  const refused = entries.filter((e) => e.state === 'refused')
  const failing = pending.some((e) => e.state === 'failed')
  return (
    <div className="flex flex-col gap-2" data-fv-unsaved={pending.length}>
      {pending.length > 0 && (
        <div className={'flex flex-col gap-2 rounded-md border p-3 text-sm ' + (failing ? 'border-attention-border bg-attention-050 text-attention-800' : 'border-border')} role="status">
          <span className="font-medium">
            {failing ? t('save.failing', { n: fsi(String(pending.length)) }) : t('save.saving', { n: fsi(String(pending.length)) })}
          </span>
          {failing && (
            <>
              <ul className="list-disc ps-5 text-xs" data-fv-unsaved-list="">
                {pending.map((e) => (
                  <li key={e.key}>
                    <bdi>{label(e)}</bdi>
                  </li>
                ))}
              </ul>
              <div>
                <ThumbButton variant="secondary" onClick={onRetry} data-fv-retry="">
                  <RotateCw className="h-4 w-4" aria-hidden />
                  {t('save.retry')}
                </ThumbButton>
              </div>
            </>
          )}
        </div>
      )}
      {refused.map((e) => (
        <ErrorBanner key={e.key} className="p-3" title={t('save.refused')} message={e.message || t('failed')}>
          <p className="text-xs">
            <bdi>{label(e)}</bdi>
          </p>
          <ThumbButton variant="secondary" className="mt-2" onClick={() => onDismiss(e.key)}>
            {t('save.dismiss')}
          </ThumbButton>
        </ErrorBanner>
      ))}
    </div>
  )
}

/** One open point of the store: how old, how often found, what was found last, and whether the store says it is done. */
function PointBlock({ point, children }: { point: FvOpenPoint; children: ReactNode }) {
  const { t, lang } = useFv()
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-2" data-fv-point={point.pointId}>
      <div className="flex flex-col gap-1 px-1 text-xs text-muted-foreground">
        <span>{t('points.facts', { days: fsi(String(point.ageDays)), visits: fsi(String(point.visitsSeen)) })}</span>
        {point.lastFinding && (
          <span>
            {t('points.lastFinding')} <bdi className="text-foreground">{point.lastFinding}</bdi>
          </span>
        )}
        {point.storeDone && (
          <span data-fv-store-done="">
            <StatusBadge sev="go">{t('points.storeDone')}</StatusBadge> {point.storeDoneNote && <bdi>{point.storeDoneNote}</bdi>}
          </span>
        )}
        {!point.itemKey && <bdi>{wordingOf(point, lang)}</bdi>}
      </div>
      {children}
    </div>
  )
}

/** The last screen: staff present by job, objective, notes, a photo of the visit, and End visit. */
function LastScreen({
  visit,
  editable,
  queue,
  enqueue,
  photos,
  waitingPhotos,
  onPhoto,
  check,
  onAsk,
  onGoToItem,
  end,
}: {
  visit: FvVisit
  editable: boolean
  queue: FvQueue
  enqueue: ReturnType<typeof useSaveQueue>['enqueue']
  photos: number
  waitingPhotos: number
  onPhoto: (file: File) => void
  /** Worked out on every render from the live answers, drafts and queue. */
  check: FvEndCheck
  /** The tap on End visit: every finding typed but not yet left is queued. */
  onAsk: () => void
  onGoToItem: (itemKey: string) => void
  end: { mutate: (notes: string) => void; isPending: boolean; isError: boolean; error: unknown }
}) {
  const { t, lang } = useFv()
  const staff = pendingChange(queue, 'staff')?.staff ?? visit.staff ?? []
  const countOf = (job: string) => staff.find((s) => s.job === job)?.count ?? 0
  const setCount = (job: string, count: number) =>
    enqueue({ kind: 'staff', staff: FV_STAFF_JOBS.map((j) => ({ job: j, count: j === job ? count : countOf(j) })) })

  const savedWords = pendingChange(queue, 'words') ?? { objective: visit.objective, notes: visit.notes }
  const [objective, setObjective] = useState(savedWords.objective)
  const [notes, setNotes] = useState(savedWords.notes)
  const saveWords = () => {
    if (objective.trim() !== savedWords.objective.trim() || notes.trim() !== savedWords.notes.trim())
      enqueue({ kind: 'words', objective: objective.trim(), notes: notes.trim() })
  }
  const [asked, setAsked] = useState(false)
  const refused = refusedOf(queue).length

  return (
    <section className="flex flex-col gap-4" data-fv-last="">
      <h2 className="text-base font-semibold">{t('last.title')}</h2>
      <fieldset className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3" data-fv-staff="">
        <legend className="px-1 text-sm font-medium">{t('staff.title')}</legend>
        {FV_STAFF_JOBS.map((job) => (
          <div key={job} className="flex items-center gap-2" data-fv-job={job}>
            <span className="min-w-0 flex-1 text-sm">{t(`staff.job.${job}`)}</span>
            <ThumbButton
              variant="secondary"
              className="w-12 px-0"
              disabled={!editable || countOf(job) <= 0}
              onClick={() => setCount(job, countOf(job) - 1)}
              aria-label={t('staff.less', { job: fsi(t(`staff.job.${job}`)) })}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </ThumbButton>
            <span className="w-8 text-center text-base font-semibold">
              <Ltr>{countOf(job)}</Ltr>
            </span>
            <ThumbButton
              variant="secondary"
              className="w-12 px-0"
              disabled={!editable || countOf(job) >= FV_STAFF_MAX}
              onClick={() => setCount(job, countOf(job) + 1)}
              aria-label={t('staff.more', { job: fsi(t(`staff.job.${job}`)) })}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </ThumbButton>
          </div>
        ))}
      </fieldset>
      <Field label={t('last.objective')}>
        <Textarea
          rows={2}
          maxLength={OBJECTIVE_MAX}
          value={objective}
          disabled={!editable}
          onChange={(e) => setObjective(e.target.value)}
          onBlur={saveWords}
          className="w-full text-base"
          data-fv-objective=""
        />
      </Field>
      <Field label={t('last.notes')}>
        <Textarea
          rows={4}
          maxLength={NOTES_MAX}
          value={notes}
          disabled={!editable}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveWords}
          className="w-full text-base"
          data-fv-notes=""
        />
      </Field>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{t('last.visitPhoto')}</span>
        <PhotoButton onPick={onPhoto} count={photos} waiting={waitingPhotos} disabled={!editable} />
      </div>

      {editable && visit.state === 'Open' && (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3" data-fv-end="">
          <ThumbButton
            onClick={() => {
              saveWords()
              onAsk()
              setAsked(true)
            }}
            data-fv-end-ask=""
          >
            {t('end.ask')}
          </ThumbButton>
          {asked && check.compulsory.length > 0 && (
            <div className="flex flex-col gap-1.5 text-sm" role="alert" data-fv-end-compulsory="">
              <span className="font-medium text-danger">{t('end.compulsory')}</span>
              <ul className="flex flex-col gap-1">
                {check.compulsory.map((i) => (
                  <li key={i.itemKey}>
                    <Link
                      to="#"
                      onClick={(e) => {
                        e.preventDefault()
                        onGoToItem(i.itemKey)
                      }}
                      className="text-primary underline"
                      data-fv-missing={i.itemKey}
                    >
                      <bdi>{wordingOf(i, lang)}</bdi>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {asked && check.blocked.length > 0 && (
            <p className="text-sm text-danger" role="alert">
              {t('end.blocked', { n: fsi(String(check.blocked.length)) })}
            </p>
          )}
          {asked && refused > 0 && (
            <p className="text-sm text-danger" role="alert" data-fv-end-refused="">
              {t('end.refused', { n: fsi(String(refused)) })}
            </p>
          )}
          {asked && check.compulsory.length === 0 && check.blocked.length === 0 && check.unsaved > 0 && (
            <p className="text-sm" role="status" data-fv-end-unsaved="">
              {t('end.unsaved', { n: fsi(String(check.unsaved)) })}
            </p>
          )}
          {asked && check.canEnd && refused === 0 && (
            <div className="flex flex-col gap-2" data-fv-end-confirm="">
              {check.optional > 0 && <p className="text-sm">{t('end.optional', { n: fsi(String(check.optional)) })}</p>}
              <ThumbButton disabled={end.isPending} onClick={() => end.mutate(notes.trim())} data-fv-end-confirm-button="">
                {end.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {t('end.confirm')}
              </ThumbButton>
            </div>
          )}
          {end.isError && <ErrorBanner className="p-3" title={t('end.failed')} message={apiErrorMessage(end.error, t('failed'))} />}
        </div>
      )}
    </section>
  )
}

/** The score, as the visitor tells the pharmacist before leaving. */
function EndedScreen({ visit, editable, today, onBrowse }: { visit: FvVisit; editable: boolean; today: string; onBrowse: () => void }) {
  const { t, lang } = useFv()
  const pct = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(visit.scorePercent)
  return (
    <div className="flex flex-col gap-3" data-fv-ended="">
      {!editable && <ReadOnly visit={visit} today={today} />}
      <div className="flex flex-col items-center gap-1 rounded-lg border border-border bg-card p-5 text-center">
        <span className="text-sm text-muted-foreground">{t('ended.title')}</span>
        <span className="text-4xl font-semibold" data-fv-score-percent="">
          {visit.maxPoints > 0 ? <Ltr>{t('ended.percent', { pct })}</Ltr> : t('ended.noScore')}
        </span>
        <span className="text-sm">
          {t('ended.points')} <Ltr>{formatCount(visit.points, visit.maxPoints)}</Ltr>
        </span>
        <span className="text-sm">{t('ended.findings', { n: fsi(String(visit.findingCount)) })}</span>
        {visit.closedBySystem && <StatusBadge sev="warn">{t('ended.system')}</StatusBadge>}
      </div>
      <ThumbButton variant={editable ? 'primary' : 'secondary'} onClick={onBrowse} data-fv-browse="">
        {editable ? t('ended.correct') : t('ended.see')}
      </ThumbButton>
      <Link to={fvStartHref(lang)} className="text-center text-sm text-primary underline" data-fv-home="">
        {t('ended.home')}
      </Link>
    </div>
  )
}

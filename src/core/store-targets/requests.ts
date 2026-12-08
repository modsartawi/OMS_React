/**
 * Store target change requests' rules (BackOffice spec 4974, ticket 4978; web 1064): a request's steps with who and when,
 * where it stands, how it ended in the store's words, what the page offers a reader, and the ask form. Pure: no React, no
 * `t` — the pages word the `key`s (`steps.*`, `stands.*`, `ask.block.*` in the `store-targets` namespace). In core so the
 * target owner's pages (web 1063) read the same rules.
 */
import { ST_NOTE_MAX, ST_REASON_NAME_MAX, type StAccess, type StEvent, type StRaiseBody, type StReason, type StRequest, type StStepPerson } from '@/core/models/store-targets'

/** A server stamp that is not the server's "none" (`0001-01-01…`). */
export const isStamp = (stamp: string | null | undefined): boolean => !!stamp && !stamp.startsWith('0001-')

/** `yyyy-MM-dd` of a server stamp, or '' for none. */
export function dayOf(stamp: string | null | undefined): string {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(stamp ?? '')
  return m && !m[1].startsWith('0001-') ? m[1] : ''
}

/** `yyyy-MM-dd HH:mm` of a server stamp, or '' for none. */
export function minuteOf(stamp: string | null | undefined): string {
  if (!isStamp(stamp)) return ''
  return (stamp ?? '').replace('T', ' ').slice(0, 16)
}

export type StepKind = 'sent' | 'level' | 'owner'
export type StepStatus = 'pending' | 'sent' | 'waiting' | 'done' | 'refused' | 'skipped' | 'answered' | 'declined' | 'unknown'

/** One step of a request: who decided it and when (from its events), or who has it now. */
export interface StStep {
  kind: StepKind
  /** The Operations level of a `level` step (`OPS_SUPERVISOR` …); '' otherwise. */
  level: string
  /** 1-based for a `level` step; 0 otherwise. */
  stepNo: number
  status: StepStatus
  by: string
  time: string
  note: string
  /** The people a waiting level step is owed to today (may be none: nobody seated). */
  waitingFor: StStepPerson[]
}

const step = (kind: StepKind, status: StepStatus, over: Partial<StStep> = {}): StStep => ({
  kind,
  level: '',
  stepNo: 0,
  status,
  by: '',
  time: '',
  note: '',
  waitingFor: [],
  ...over,
})

/** The last event of a kind at a step (a step is decided once; the last wins should the server ever send two). */
const lastEvent = (events: readonly StEvent[], kinds: readonly string[], stepNo?: number): StEvent | undefined =>
  [...events].reverse().find((e) => kinds.includes(e.kind) && (stepNo === undefined || e.stepNo === stepNo))

/**
 * The request's steps in order: sent by the store, each level of its chain (`stepLevels`, snapshotted at submit), then the
 * target owner. A decided step carries who and when from its event; the list's rows carry no events, so their decided steps
 * say only that they are decided.
 */
export function stepsOf(r: StRequest): StStep[] {
  const events = r.events ?? []
  if (r.state === 'Draft') return [step('sent', 'pending')]
  const submitted = lastEvent(events, ['Submitted'])
  const steps: StStep[] = [
    step('sent', 'sent', {
      by: submitted?.by ?? r.raisedBy,
      time: submitted?.time ?? (isStamp(r.submittedTime) ? r.submittedTime : ''),
    }),
  ]
  let stopped = false
  r.stepLevels.forEach((level, i) => {
    const no = i + 1
    const decided = lastEvent(events, ['Approved', 'Refused'], no)
    if (stopped) {
      steps.push(step('level', 'skipped', { level, stepNo: no }))
      return
    }
    if (decided) {
      const refused = decided.kind === 'Refused'
      if (refused) stopped = true
      steps.push(step('level', refused ? 'refused' : 'done', { level, stepNo: no, by: decided.by, time: decided.time, note: decided.note }))
      return
    }
    if (r.state === 'Waiting' && no === r.stepNo) {
      steps.push(step('level', 'waiting', { level, stepNo: no, waitingFor: r.waitingFor ?? [] }))
      return
    }
    // No event for it: worked out from the state (a list row, or an answer the events do not hold).
    const status: StepStatus =
      r.state === 'Waiting' ? (no < r.stepNo ? 'done' : 'pending') : r.state === 'Refused' ? 'unknown' : 'done'
    steps.push(step('level', status, { level, stepNo: no }))
  })
  if (r.state === 'Answered' || r.state === 'Declined')
    steps.push(
      step('owner', r.state === 'Answered' ? 'answered' : 'declined', {
        by: r.answeredBy,
        time: isStamp(r.answeredTime) ? r.answeredTime : '',
        note: r.answerNote,
      }),
    )
  else if (r.state === 'WithOwner') steps.push(step('owner', 'waiting'))
  else if (r.state === 'Refused') steps.push(step('owner', 'skipped'))
  else steps.push(step('owner', 'pending'))
  return steps
}

export type StandsKey = 'draft' | 'waiting' | 'withOwner' | 'refused' | 'declined' | 'answered' | 'unknown'

/** Where a request stands and who has it: a waiting level with its people, the target owner, or its end. */
export function whereItStands(r: Pick<StRequest, 'state' | 'stepLevel' | 'waitingFor'>): { key: StandsKey; level: string; people: StStepPerson[] } {
  switch (r.state) {
    case 'Draft':
      return { key: 'draft', level: '', people: [] }
    case 'Waiting':
      return { key: 'waiting', level: r.stepLevel, people: r.waitingFor ?? [] }
    case 'WithOwner':
      return { key: 'withOwner', level: '', people: [] }
    case 'Refused':
      return { key: 'refused', level: '', people: [] }
    case 'Declined':
      return { key: 'declined', level: '', people: [] }
    case 'Answered':
      return { key: 'answered', level: '', people: [] }
    default:
      return { key: 'unknown', level: '', people: [] }
  }
}

/** How a closed request ended, as the store reads it: the refusal's note (who, when, at which level) or the owner's reason. */
export function closingWords(r: StRequest): { kind: 'refused' | 'declined' | 'answered'; note: string; by: string; time: string; level: string } | null {
  if (r.state === 'Refused') {
    const e = lastEvent(r.events ?? [], ['Refused'])
    return { kind: 'refused', note: e?.note ?? '', by: e?.by ?? '', time: e?.time ?? '', level: e?.stepLevel ?? '' }
  }
  if (r.state === 'Declined' || r.state === 'Answered')
    return { kind: r.state === 'Declined' ? 'declined' : 'answered', note: r.answerNote, by: r.answeredBy, time: isStamp(r.answeredTime) ? r.answeredTime : '', level: '' }
  return null
}

/**
 * What the page offers on a request (every door checks again):
 * - `submit`: the store sends its own draft (Raise, a store of the reader's);
 * - `decide`: approve or refuse the step owed to the reader — the server's `awaitsMe`, the Approve grant AND the store in the
 *   reader's reach, so the buttons are absent for a store outside it whatever a row says;
 * - `answer`: the target owner answers a request every step approved.
 */
export function offeredActions(
  r: Pick<StRequest, 'state' | 'store' | 'awaitsMe'>,
  access: StAccess | null | undefined,
): { submit: boolean; decide: boolean; answer: boolean } {
  const reaches = (access?.stores ?? []).includes(r.store)
  return {
    submit: r.state === 'Draft' && !!access?.canRaise && reaches,
    decide: r.state === 'Waiting' && r.awaitsMe && !!access?.canApprove && reaches,
    answer: r.state === 'WithOwner' && !!access?.canAnswer,
  }
}

/** A reason in the page language: its Arabic when the owner gave one, else its English. */
export const reasonName = (reason: { nameEn: string; nameAr: string }, lang: 'en' | 'ar'): string =>
  lang === 'ar' ? reason.nameAr || reason.nameEn : reason.nameEn

/** A request's reason in the page language. */
export const requestReasonName = (r: Pick<StRequest, 'reasonNameEn' | 'reasonNameAr' | 'reasonCode'>, lang: 'en' | 'ar'): string =>
  reasonName({ nameEn: r.reasonNameEn || r.reasonCode, nameAr: r.reasonNameAr }, lang)

/** A person a step is owed to, in the page language, with their number when the name is missing. */
export const personName = (p: StStepPerson, lang: 'en' | 'ar'): string => (lang === 'ar' ? p.nameAr || p.nameEn : p.nameEn) || p.employeeNumber

// ----- the ask form -----

const pad = (n: number) => String(n).padStart(2, '0')

/** `yyyy-MM` of a local date. */
export const monthOf = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

/** A month's first and last day (`yyyy-MM-dd`). */
export function periodOfMonth(month: string): { from: string; to: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(month)
  if (!m) return { from: '', to: '' }
  const last = new Date(Number(m[1]), Number(m[2]), 0).getDate()
  return { from: `${month}-01`, to: `${month}-${pad(last)}` }
}

/** The months a store may ask about: last month, this month and the two ahead (local wall clock). */
export function monthsOffered(now: Date): string[] {
  return [-1, 0, 1, 2].map((k) => monthOf(new Date(now.getFullYear(), now.getMonth() + k, 1)))
}

export interface AskForm {
  store: string
  month: string
  from: string
  to: string
  reason: string
  note: string
}

/** A fresh form: the month's whole period. */
export const emptyAsk = (store: string, month: string): AskForm => ({ store, month, ...periodOfMonth(month), reason: '', note: '' })

export const ASK_BLOCKS = ['store', 'month', 'reason', 'period', 'periodOrder', 'periodMonth', 'fileNotPossible', 'file', 'noteTooLong'] as const
export type AskBlock = (typeof ASK_BLOCKS)[number]

const DAY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Why the request cannot be asked yet, or null. `files` = the files picked that the browser admits. A reason that needs a
 * file refuses the request without one, before anything is sent (the server refuses its submit again, STT-305). `canFile`
 * false (no File Server, or no `Attachments:03:STORE_TARGET_REQ`): such a reason cannot be asked at all, said before a draft
 * is raised that could never be sent.
 */
export function askBlock(f: AskForm, reasons: readonly StReason[], files: number, canFile = true): AskBlock | null {
  if (f.store.trim() === '') return 'store'
  if (!/^\d{4}-\d{2}$/.test(f.month)) return 'month'
  const reason = reasons.find((r) => r.code === f.reason && r.active)
  if (!reason) return 'reason'
  if (!DAY.test(f.from) || !DAY.test(f.to)) return 'period'
  if (f.to < f.from) return 'periodOrder'
  const { from, to } = periodOfMonth(f.month)
  if (f.from < from || f.to > to) return 'periodMonth'
  if (reason.needsFile && !canFile) return 'fileNotPossible'
  if (reason.needsFile && files === 0) return 'file'
  if (f.note.trim().length > ST_NOTE_MAX) return 'noteTooLong'
  return null
}

/** The body `POST StoreTargetRequests` takes (call only when `askBlock` is null). */
export const askBody = (f: AskForm): StRaiseBody => ({
  store: f.store.trim(),
  month: f.month,
  from: f.from,
  to: f.to,
  reason: f.reason,
  note: f.note.trim(),
})

/** A refusal or a decline needs its note (≤ 400); an approval's note is optional (≤ 400). */
export function noteBlock(note: string, required: boolean): 'note' | 'tooLong' | null {
  const text = note.trim()
  if (required && text === '') return 'note'
  return text.length > ST_NOTE_MAX ? 'tooLong' : null
}

export const REASON_BLOCKS = ['nameEn', 'tooLong'] as const

/** A reason needs its English name; neither name past the server's width (100). */
export function reasonBlock(r: Pick<StReason, 'nameEn' | 'nameAr'>): (typeof REASON_BLOCKS)[number] | null {
  if (r.nameEn.trim() === '') return 'nameEn'
  return r.nameEn.trim().length > ST_REASON_NAME_MAX || r.nameAr.trim().length > ST_REASON_NAME_MAX ? 'tooLong' : null
}

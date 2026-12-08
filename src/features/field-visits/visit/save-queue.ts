/**
 * The phone's changes on their way to the server (oms 1061, spec 4966 story 10: "a lost signal does not lose the visit").
 * Pure: the page holds the queue, sends `nextToSend` one at a time, and reports back with `saved` / `failed`.
 *
 * - The newest change of a thing wins (an item's answer, the staff, the words; a photo is its own thing per file). A reply
 *   to an older change never clears a newer one.
 * - A failure the server did not decide (no connection, a 5xx) keeps the change, shows it unsaved and is retried
 *   (`retryDelay`, and at once when the phone is back online). A refusal (`FV-*`) is shown with its message and not
 *   retried: sending it again would be refused again.
 * - Answers, staff and words outlive a reload (`storedQueue` / `restoreQueue`); a photo's bytes do not.
 */
import { ApiError, apiErrorKind, apiErrorMessage } from '@/core/api'
import type { FvStaffLine } from '@/core/models/field-visits'
import type { FvDraft } from '@/core/field-visits/visit'

export type FvChange =
  | { kind: 'answer'; itemKey: string; score: number | null; finding: string }
  | { kind: 'staff'; staff: FvStaffLine[] }
  | { kind: 'words'; objective: string; notes: string }
  | { kind: 'photo'; itemKey: string; clientRequestId: string; file: Blob; fileName: string }

export type FvEntryState = 'waiting' | 'sending' | 'failed' | 'refused'

export interface FvEntry {
  key: string
  seq: number
  change: FvChange
  state: FvEntryState
  attempts: number
  message: string
}

export interface FvQueue {
  entries: FvEntry[]
  seq: number
  /** The key of the change on its way, if any: one at a time, so the server sees the taps in order. */
  inFlight: string | null
}

export const emptyQueue: FvQueue = { entries: [], seq: 0, inFlight: null }

export function keyOf(change: FvChange): string {
  switch (change.kind) {
    case 'answer':
      return `answer:${change.itemKey}`
    case 'photo':
      return `photo:${change.clientRequestId}`
    default:
      return change.kind
  }
}

/** A change made on the phone: it replaces the waiting change of the same thing, keeping its place. */
export function enqueue(q: FvQueue, change: FvChange): FvQueue {
  const seq = q.seq + 1
  const key = keyOf(change)
  const entry: FvEntry = { key, seq, change, state: 'waiting', attempts: 0, message: '' }
  const at = q.entries.findIndex((e) => e.key === key)
  const entries = at < 0 ? [...q.entries, entry] : q.entries.map((e, i) => (i === at ? entry : e))
  return { ...q, entries, seq }
}

/** The change to send now: the first waiting one, while nothing is on its way. */
export const nextToSend = (q: FvQueue): FvEntry | undefined => (q.inFlight ? undefined : q.entries.find((e) => e.state === 'waiting'))

const patch = (q: FvQueue, key: string, f: (e: FvEntry) => FvEntry | null): FvEntry[] =>
  q.entries.flatMap((e) => {
    if (e.key !== key) return [e]
    const next = f(e)
    return next ? [next] : []
  })

export const sending = (q: FvQueue, sent: FvEntry): FvQueue => ({
  ...q,
  inFlight: sent.key,
  entries: patch(q, sent.key, (e) => (e.seq === sent.seq ? { ...e, state: 'sending' } : e)),
})

/** The server took `sent`: gone, unless a newer change of the same thing came meanwhile. */
export const saved = (q: FvQueue, sent: FvEntry): FvQueue => ({
  ...q,
  inFlight: null,
  entries: patch(q, sent.key, (e) => (e.seq === sent.seq ? null : e)),
})

/**
 * Whether a failure is the server's decision (shown, never retried) rather than the way there: a coded refusal, or any
 * bare 4xx (a 413 for a photo over the request limit, a 403 after a grant was taken, a 404 once the switch is off) but a
 * timeout (408) or a throttle (429). Sending it again would get the same answer.
 */
export function isRefusal(err: unknown): boolean {
  if (apiErrorKind(err) === 'business') return true
  const status = err instanceof ApiError ? err.statusCode : 0
  return status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429
}

export const failed = (q: FvQueue, sent: FvEntry, err: unknown): FvQueue => ({
  ...q,
  inFlight: null,
  entries: patch(q, sent.key, (e) =>
    e.seq === sent.seq
      ? { ...e, state: isRefusal(err) ? 'refused' : 'failed', attempts: e.attempts + 1, message: apiErrorMessage(err, '') }
      : e,
  ),
})

/** The retry is due (or the phone is back online): every failed change waits to be sent again. */
export const retryAll = (q: FvQueue): FvQueue => ({
  ...q,
  entries: q.entries.map((e) => (e.state === 'failed' ? { ...e, state: 'waiting' } : e)),
})

/** A refused change the visitor has read: dropped (the server's state stands). */
export const dismiss = (q: FvQueue, key: string): FvQueue => ({ ...q, entries: patch(q, key, (e) => (e.state === 'refused' ? null : e)) })

/** How long after the n-th failure the next try waits. */
export const retryDelay = (attempts: number): number => [2000, 5000, 10000][attempts - 1] ?? 30000

/** Every change not saved yet, in the order made (the refused ones too, until dismissed). */
export const unsavedOf = (q: FvQueue): FvEntry[] => q.entries

/** The changes still on their way (waiting, sending or failed): what 'End visit' waits for. */
export const pendingOf = (q: FvQueue): FvEntry[] => q.entries.filter((e) => e.state !== 'refused')

/** The changes the server refused: 'End visit' asks to read them first. */
export const refusedOf = (q: FvQueue): FvEntry[] => q.entries.filter((e) => e.state === 'refused')

/** The newest staff or words change still on its way (a refused one is not shown as current). */
export function pendingChange<K extends 'staff' | 'words'>(q: FvQueue, kind: K): Extract<FvChange, { kind: K }> | undefined {
  const entry = pendingOf(q).find((e) => e.change.kind === kind)
  return entry?.change as Extract<FvChange, { kind: K }> | undefined
}

/** The answers on their way (not the refused ones), by item: the page shows them as answered. */
export function waitingAnswers(q: FvQueue): Record<string, FvDraft> {
  const out: Record<string, FvDraft> = {}
  for (const e of q.entries)
    if (e.change.kind === 'answer' && e.state !== 'refused') out[e.change.itemKey] = { score: e.change.score, finding: e.change.finding }
  return out
}

/** What a reload keeps: every change still on its way but a photo (its bytes do not fit a phone's storage), as plain data.
 *  A refused change is not kept: a reload must not send it again. */
export const storedQueue = (q: FvQueue): FvChange[] =>
  pendingOf(q).filter((e) => e.change.kind !== 'photo').map((e) => e.change)

/** The queue a reload starts from; anything unreadable starts empty. */
export function restoreQueue(raw: unknown): FvQueue {
  if (!Array.isArray(raw)) return emptyQueue
  let q = emptyQueue
  for (const c of raw as FvChange[]) {
    if (!c || typeof c !== 'object') continue
    if (c.kind === 'answer' && typeof c.itemKey === 'string' && (c.score === null || typeof c.score === 'number') && typeof c.finding === 'string')
      q = enqueue(q, { kind: 'answer', itemKey: c.itemKey, score: c.score, finding: c.finding })
    else if (c.kind === 'staff' && Array.isArray(c.staff)) q = enqueue(q, { kind: 'staff', staff: c.staff })
    else if (c.kind === 'words' && typeof c.objective === 'string' && typeof c.notes === 'string')
      q = enqueue(q, { kind: 'words', objective: c.objective, notes: c.notes })
  }
  return q
}

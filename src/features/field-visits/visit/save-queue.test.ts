/**
 * oms 1061 — "Every tap is saved; a failed save is shown and retried" (spec 4966 story 10). The phone's queue of changes on
 * their way to the server, pure: the newest change of each thing wins, a lost connection keeps the change and retries it,
 * a refusal is shown and not retried, and a reload finds the answers still waiting.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import {
  emptyQueue,
  enqueue,
  failed,
  nextToSend,
  restoreQueue,
  pendingChange,
  pendingOf,
  refusedOf,
  retryDelay,
  retryAll,
  saved,
  sending,
  storedQueue,
  unsavedOf,
  waitingAnswers,
} from './save-queue'

const answer = (itemKey: string, score: number | null, finding = '') => ({ kind: 'answer' as const, itemKey, score, finding })
const offline = new ApiError('network', 'No connection', 0)

describe('the save queue', () => {
  it('a tap waits, is sent, and once saved is gone', () => {
    let q = enqueue(emptyQueue, answer('a', 5))
    expect(unsavedOf(q).map((e) => e.key)).toEqual(['answer:a'])
    const next = nextToSend(q)!
    q = sending(q, next)
    expect(nextToSend(q)).toBeUndefined() // one at a time, in order
    q = saved(q, next)
    expect(unsavedOf(q)).toEqual([])
  })

  it('🚩 the newest change of an item wins, also over one already on its way', () => {
    let q = enqueue(emptyQueue, answer('a', 1, 'Dusty'))
    const first = nextToSend(q)!
    q = sending(q, first)
    q = enqueue(q, answer('a', 5))
    q = saved(q, first) // the old answer's reply does not clear the newer one
    expect(waitingAnswers(q)).toEqual({ a: { score: 5, finding: '' } })
    expect(nextToSend(q)?.change).toEqual(answer('a', 5))
  })

  it('🚩 a lost connection keeps the answer, shows it unsaved, and retries it', () => {
    let q = enqueue(emptyQueue, answer('a', 3, 'Fridge at 11 °C'))
    const next = nextToSend(q)!
    q = failed(sending(q, next), next, offline)
    expect(unsavedOf(q)).toEqual([expect.objectContaining({ key: 'answer:a', state: 'failed', attempts: 1 })])
    expect(nextToSend(q)).toBeUndefined() // until the retry is due
    expect(waitingAnswers(q)).toEqual({ a: { score: 3, finding: 'Fridge at 11 °C' } }) // still shown as answered
    q = retryAll(q)
    expect(nextToSend(q)?.key).toBe('answer:a')
  })

  it('🚩 a server refusal is shown with its message and not retried', () => {
    const refused = new ApiError('business', 'A visit is corrected on its own day only.', 400, [{ errorCode: 'FV-DAY', internalErrorCode: '', errorMessage: 'A visit is corrected on its own day only.' }])
    let q = enqueue(emptyQueue, answer('a', 5))
    const next = nextToSend(q)!
    q = retryAll(failed(sending(q, next), next, refused))
    expect(unsavedOf(q)).toEqual([expect.objectContaining({ state: 'refused', message: 'A visit is corrected on its own day only.' })])
    expect(nextToSend(q)).toBeUndefined()
  })

  it('🚩 a bare 4xx (a photo over the request limit, a grant taken, the switch off) is a refusal too; a timeout or throttle is retried', () => {
    for (const status of [403, 404, 413, 422]) {
      let q = enqueue(emptyQueue, answer('a', 5))
      const next = nextToSend(q)!
      q = failed(sending(q, next), next, new ApiError('unknown', 'x', status))
      expect([status, refusedOf(q).length]).toEqual([status, 1])
    }
    for (const status of [408, 429, 500, 503]) {
      let q = enqueue(emptyQueue, answer('a', 5))
      const next = nextToSend(q)!
      q = failed(sending(q, next), next, new ApiError(status >= 500 ? 'server' : 'unknown', 'x', status))
      expect([status, pendingOf(q).map((e) => e.state)]).toEqual([status, ['failed']])
    }
  })

  it('a refused staff count is not shown as current; the one on its way is', () => {
    let q = enqueue(emptyQueue, { kind: 'staff', staff: [{ job: 'PHARMACIST', count: 2 }] })
    expect(pendingChange(q, 'staff')?.staff).toEqual([{ job: 'PHARMACIST', count: 2 }])
    const next = nextToSend(q)!
    q = failed(sending(q, next), next, new ApiError('business', 'A count is 0 to 99.', 400))
    expect(pendingChange(q, 'staff')).toBeUndefined()
  })

  it('retries back off: 2 s, 5 s, 10 s, then every 30 s', () => {
    expect([1, 2, 3, 4, 9].map(retryDelay)).toEqual([2000, 5000, 10000, 30000, 30000])
  })

  it('staff and words are one change each; a photo per file', () => {
    let q = enqueue(emptyQueue, { kind: 'staff', staff: [{ job: 'PHARMACIST', count: 2 }] })
    q = enqueue(q, { kind: 'staff', staff: [{ job: 'PHARMACIST', count: 3 }] })
    q = enqueue(q, { kind: 'words', objective: 'Monthly check', notes: '' })
    q = enqueue(q, { kind: 'photo', itemKey: 'a', clientRequestId: 'c1', file: new Blob(['x']), fileName: 'p.jpg' })
    q = enqueue(q, { kind: 'photo', itemKey: 'a', clientRequestId: 'c2', file: new Blob(['y']), fileName: 'p.jpg' })
    expect(unsavedOf(q).map((e) => e.key)).toEqual(['staff', 'words', 'photo:c1', 'photo:c2'])
  })

  it('a reload does not send a refused change again', () => {
    let q = enqueue(emptyQueue, answer('a', 3, ''))
    const next = nextToSend(q)!
    q = failed(sending(q, next), next, new ApiError('business', 'Write what was found.', 400))
    expect(storedQueue(q)).toEqual([])
  })

  it('a reload finds the answers, staff and words still waiting (never a photo’s bytes)', () => {
    let q = enqueue(emptyQueue, answer('a', 3, 'Expired stock on shelf'))
    q = enqueue(q, { kind: 'words', objective: 'x', notes: 'y' })
    q = enqueue(q, { kind: 'photo', itemKey: 'a', clientRequestId: 'c1', file: new Blob(['x']), fileName: 'p.jpg' })
    const stored = storedQueue(q)
    const back = restoreQueue(JSON.parse(JSON.stringify(stored)))
    expect(unsavedOf(back).map((e) => [e.key, e.state])).toEqual([
      ['answer:a', 'waiting'],
      ['words', 'waiting'],
    ])
    expect(restoreQueue('garbage')).toEqual(emptyQueue)
  })
})

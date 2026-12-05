import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReportJobDetail, ReportJobStatus } from '@/core/reporting/api'
import { job } from '@/core/reporting/test-fixtures'
import { DISPLAY_POLL_MS, waitForDisplay, type DisplayOutcome } from './display-wait'

// Ticket 4832: a Display is an ordinary job the page waits on. A fast result is shown in place; one still running when
// the wait (Reporting:DisplayWaitSeconds, 30 s) runs out moves to the background — the page stops waiting, the job runs on.

const detail = (status: ReportJobStatus): ReportJobDetail => ({
  job: job({ jobId: 'JD', status, startedAs: 'Display' }),
  tables: [],
  parameters: [],
})

/** A detail door answering the given statuses in turn, then the last one for ever; counts its reads. */
function door(...statuses: ReportJobStatus[]) {
  const calls: number[] = []
  const read = vi.fn(async (jobId: string) => {
    expect(jobId).toBe('JD')
    calls.push(Date.now())
    return detail(statuses[Math.min(calls.length - 1, statuses.length - 1)])
  })
  return { read, calls }
}

describe('waiting on a Display', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-06T10:00:00') }))
  afterEach(() => vi.useRealTimers())

  it('a fast result is shown in place', async () => {
    const { read } = door('Waiting', 'Running', 'Done')
    let outcome: DisplayOutcome | null | undefined
    void waitForDisplay({ jobId: 'JD', read, waitMs: 30_000 }).then((o) => (outcome = o))

    await vi.advanceTimersByTimeAsync(2 * DISPLAY_POLL_MS)

    expect(outcome?.kind).toBe('shown')
    expect(outcome?.kind === 'shown' && outcome.detail.job.status).toBe('Done')
    expect(read).toHaveBeenCalledTimes(3)
  })

  it('still running at 30 s: moved to the background, and the page stops asking', async () => {
    const { read } = door('Running')
    let outcome: DisplayOutcome | null | undefined
    void waitForDisplay({ jobId: 'JD', read, waitMs: 30_000 }).then((o) => (outcome = o))

    await vi.advanceTimersByTimeAsync(29_000)
    expect(outcome, 'not yet: 29 s is inside the wait').toBeUndefined()

    await vi.advanceTimersByTimeAsync(1_000)
    expect(outcome).toEqual({ kind: 'moved' })

    const reads = read.mock.calls.length
    await vi.advanceTimersByTimeAsync(60_000)
    expect(read.mock.calls.length, 'no read after it moved to the background').toBe(reads)
  })

  it('the wait is the setting, not a constant', async () => {
    const { read } = door('Running')
    let outcome: DisplayOutcome | null | undefined
    void waitForDisplay({ jobId: 'JD', read, waitMs: 5_000 }).then((o) => (outcome = o))

    await vi.advanceTimersByTimeAsync(5_000)
    expect(outcome).toEqual({ kind: 'moved' })
  })

  it('a result that lands on the last read is still shown, not moved', async () => {
    const statuses: ReportJobStatus[] = Array.from({ length: 30 }, () => 'Running')
    const { read } = door(...statuses, 'Done')
    let outcome: DisplayOutcome | null | undefined
    void waitForDisplay({ jobId: 'JD', read, waitMs: 30_000 }).then((o) => (outcome = o))

    await vi.advanceTimersByTimeAsync(30_000)
    expect(outcome?.kind).toBe('shown')
  })

  it('a failed or cancelled run ends the wait with the job', async () => {
    const { read } = door('Running', 'Failed')
    let outcome: DisplayOutcome | null | undefined
    void waitForDisplay({ jobId: 'JD', read, waitMs: 30_000 }).then((o) => (outcome = o))

    await vi.advanceTimersByTimeAsync(DISPLAY_POLL_MS)
    expect(outcome?.kind).toBe('ended')
    expect(outcome?.kind === 'ended' && outcome.job.status).toBe('Failed')
  })

  it('leaving the page stops the wait and asks nothing more', async () => {
    const { read } = door('Running')
    const leave = new AbortController()
    let outcome: DisplayOutcome | null | undefined
    void waitForDisplay({ jobId: 'JD', read, waitMs: 30_000, signal: leave.signal }).then((o) => (outcome = o))

    await vi.advanceTimersByTimeAsync(3 * DISPLAY_POLL_MS)
    leave.abort()
    await vi.advanceTimersByTimeAsync(0)
    expect(outcome).toBeNull()
    const reads = read.mock.calls.length
    await vi.advanceTimersByTimeAsync(30_000)
    expect(read.mock.calls.length).toBe(reads)
  })
})

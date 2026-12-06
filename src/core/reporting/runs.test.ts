import { describe, expect, it } from 'vitest'
import { job } from './test-fixtures'
import { RUN_REFRESH_MS, finishedSince, runActions, runsPollInterval, runsRefreshEvery, unopenedCount } from './runs'

// Ticket 4831: what each run offers on My reports & exports, when the shell polls, which runs just finished (the toast)
// and how many finished runs are still unopened (the menu's count).

describe('a run’s actions', () => {
  it('a finished report: open and download', () => {
    expect(runActions(job())).toEqual({
      open: true, download: true, cancel: false, cancelling: false, runAgain: false, removed: false, lostGrant: false,
    })
  })

  it('a finished report whose run grant was lost: listed, neither opened nor downloaded', () => {
    expect(runActions(job({ canOpen: false }))).toMatchObject({ open: false, download: false, lostGrant: true })
  })

  it('a waiting run of either kind: cancel only', () => {
    for (const kind of ['Report', 'Export'] as const)
      expect(runActions(job({ kind, status: 'Waiting', canOpen: false, fileAvailable: false }))).toEqual({
        open: false, download: false, cancel: true, cancelling: false, runAgain: false, removed: false, lostGrant: false,
      })
  })

  it('a running run: cancel (4828), until its cancel is asked for — then it says it is being stopped', () => {
    const running = job({ status: 'Running', canOpen: false, fileAvailable: false })
    expect(runActions(running)).toMatchObject({ open: false, download: false, cancel: true, cancelling: false })
    expect(runActions({ ...running, cancelRequested: true })).toMatchObject({ cancel: false, cancelling: true })
  })

  it('an expired report: removed, and Run again with the same parameters', () => {
    expect(runActions(job({ fileDeletedTime: '2027-01-05T02:00:00', fileAvailable: false, canOpen: false }))).toEqual({
      open: false, download: false, cancel: false, cancelling: false, runAgain: true, removed: true, lostGrant: false,
    })
  })

  it('a failed or cancelled report: Run again', () => {
    expect(runActions(job({ status: 'Failed', canOpen: false, fileAvailable: false })).runAgain).toBe(true)
    expect(runActions(job({ status: 'Cancelled', canOpen: false, fileAvailable: false })).runAgain).toBe(true)
  })

  it('an export: download while kept, removed once swept, never opened nor run again', () => {
    const exp = job({ kind: 'Export', reportKey: 'DeliveryList', canOpen: false })
    expect(runActions(exp)).toEqual({
      open: false, download: true, cancel: false, cancelling: false, runAgain: false, removed: false, lostGrant: false,
    })
    expect(runActions({ ...exp, fileAvailable: false, fileDeletedTime: '2026-12-12T02:00:00' })).toMatchObject({
      download: false, removed: true, runAgain: false,
    })
  })
})

describe('the shell’s poll', () => {
  it('polls while any run waits or runs, and stops when none does', () => {
    expect(runsRefreshEvery([job(), job({ jobId: 'J2', status: 'Running' })])).toBe(RUN_REFRESH_MS)
    expect(runsRefreshEvery([job({ status: 'Waiting' })])).toBe(RUN_REFRESH_MS)
    expect(runsRefreshEvery([job(), job({ status: 'Failed' })])).toBe(false)
    expect(runsRefreshEvery(undefined)).toBe(false)
  })

  it('a run that was waiting or running and is now finished has just finished — once', () => {
    const before = [job({ jobId: 'A', status: 'Running' }), job({ jobId: 'B', status: 'Waiting' }), job({ jobId: 'C' })]
    const after = [job({ jobId: 'A' }), job({ jobId: 'B', status: 'Running' }), job({ jobId: 'C' })]
    expect(finishedSince(before, after).map((j) => j.jobId)).toEqual(['A'])
    expect(finishedSince(after, after)).toEqual([])
    // The first read is a baseline: runs finished before the page was opened raise nothing.
    expect(finishedSince(undefined, after)).toEqual([])
  })

  // Review fix (spec 4822): a Quick background run can finish between two reads, so the shell never sees it live. A run
  // the baseline did not hold that is already finished has just finished too; one the baseline held finished stays quiet.
  it('a run new since the baseline and already finished has just finished', () => {
    const before = [job({ jobId: 'OLD' })]
    const after = [job({ jobId: 'QUICK' }), job({ jobId: 'QFAIL', status: 'Failed' }), job({ jobId: 'NEW', status: 'Waiting' }), job({ jobId: 'OLD' })]
    expect(finishedSince(before, after).map((j) => j.jobId)).toEqual(['QUICK', 'QFAIL'])
    expect(finishedSince(after, after)).toEqual([])
    expect(finishedSince([], [job({ jobId: 'QUICK' })]).map((j) => j.jobId)).toEqual(['QUICK'])
  })

  // Review fix (spec 4822): while the list read fails the poll stops (no request every 5 s against a down door); a
  // manual Refresh or a window focus reads again.
  it('stops polling while the read fails, even with live runs cached', () => {
    const live = [job({ status: 'Running' })]
    expect(runsPollInterval({ data: live, status: 'success' })).toBe(RUN_REFRESH_MS)
    expect(runsPollInterval({ data: live, status: 'error' })).toBe(false)
    expect(runsPollInterval({ data: undefined, status: 'pending' })).toBe(false)
    expect(runsPollInterval({ data: [job()], status: 'success' })).toBe(false)
  })

  it('the unopened count is the finished runs seen to finish and not opened since', () => {
    const jobs = [job({ jobId: 'A' }), job({ jobId: 'B' }), job({ jobId: 'C', status: 'Failed' })]
    expect(unopenedCount(jobs, ['A', 'C', 'GONE'])).toBe(1)
    expect(unopenedCount(jobs, [])).toBe(0)
  })
})

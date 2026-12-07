import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { LIVE_KEY, runningReportsApi, type LiveJob, type LiveView } from './api'
import { CancelForm, LiveBody } from './RunningReportsPage'
import { drawRunning, seeded } from './test-render'

// Ticket 4834: Running reports — a card per source (busy of slots, waiting, paused), every live run of every user,
// amber past 30 minutes, red when the worker went silent; cancel needs a reason; pause / resume per source.

afterEach(() => vi.restoreAllMocks())

const job = (over: Partial<LiveJob>): LiveJob => ({
  jobId: 'J1',
  jobNumber: '261206-170000-001',
  kind: 'Report',
  reportKey: 'PosSapCompare',
  title: 'POS-SAP compare',
  requestedBy: 'u.one',
  status: 'Running',
  startedAs: 'Background',
  parametersJson: '{"dates":{"from":"2026-11-01","to":"2026-11-30"}}',
  fromDate: '2026-11-01T00:00:00',
  toDate: '2026-11-30T00:00:00',
  sources: ['Replica', 'Hana'],
  addedTime: '2026-12-06T17:50:00',
  startedTime: '2026-12-06T17:55:00',
  heartbeatTime: '2026-12-06T17:59:50',
  phase: 'Reading SAP',
  rowCount: 1200,
  cancelRequested: false,
  pausedSources: [],
  ...over,
})

const VIEW: LiveView = {
  serverTime: '2026-12-06T18:00:00',
  leaseSeconds: 300,
  sources: [
    { source: 'OmsPrimary', slots: 1, busy: 0, waiting: 0, paused: false, pausedBy: '', pausedTime: null },
    { source: 'Replica', slots: 2, busy: 2, waiting: 1, paused: false, pausedBy: '', pausedTime: null },
    { source: 'Hana', slots: 2, busy: 2, waiting: 1, paused: true, pausedBy: 'm.admin', pausedTime: '2026-12-06T17:40:00' },
  ],
  jobs: [
    job({ jobId: 'J-OK' }),
    job({ jobId: 'J-SLOW', startedTime: '2026-12-06T17:00:00' }),
    job({ jobId: 'J-SILENT', heartbeatTime: '2026-12-06T17:40:00' }),
    job({ jobId: 'J-STOP', cancelRequested: true }),
    job({ jobId: 'J-WAIT', status: 'Waiting', startedTime: null, heartbeatTime: null, phase: '', rowCount: 0, pausedSources: ['Hana'] }),
  ],
}

const draw = (view: LiveView = VIEW, lng: 'en' | 'ar' = 'en') =>
  drawRunning(createElement(LiveBody), lng, seeded([[LIVE_KEY, view]]))

const row = (html: string, id: string) => {
  const m = html.match(new RegExp(`<tr[^>]*data-live-job="${id}"[\\s\\S]*?</tr>`))
  expect(m, id).not.toBeNull()
  return m![0]
}

describe('Running reports', () => {
  it('a card per source: busy of slots, waiting, and who paused it', () => {
    const html = draw()
    const card = (s: string) => html.match(new RegExp(`<section[^>]*data-source-card="${s}"[\\s\\S]*?</section>`))![0]
    expect(card('Replica')).toContain('2 of 2 slots running')
    expect(card('Replica')).toContain('1 waiting')
    expect(card('Replica')).toContain('data-source-pause=')
    expect(card('Hana')).toContain('data-source-paused=')
    expect(card('Hana')).toContain('m.admin')
    expect(card('Hana')).toContain('data-source-resume=')
    expect(card('OmsPrimary')).toContain('0 of 1 slots running')
  })

  it('every live run, flagged amber past 30 minutes and red when the worker is silent', () => {
    const html = draw()
    expect(row(html, 'J-OK')).not.toMatch(/data-live-flag=/)
    expect(row(html, 'J-SLOW')).toContain('data-live-flag="slow"')
    expect(row(html, 'J-SILENT')).toContain('data-live-flag="silent"')
    expect(row(html, 'J-SILENT')).toContain('Worker silent: the lease frees it, or cancel now')
    expect(row(html, 'J-OK')).toContain('u.one')
    expect(row(html, 'J-OK')).toContain('Reading SAP')
    expect(row(html, 'J-OK')).toContain('1,200')
  })

  it('a run being stopped offers no second cancel; a waiting one needing a paused source says so', () => {
    const html = draw()
    expect(row(html, 'J-OK')).toContain('data-live-cancel=')
    expect(row(html, 'J-STOP')).not.toContain('data-live-cancel=')
    expect(row(html, 'J-STOP')).toContain('Being stopped')
    expect(row(html, 'J-WAIT')).toContain('paused by an administrator')
  })

  it('draws in Arabic', () => {
    const html = draw(VIEW, 'ar')
    expect(html).toContain('التقارير الجارية')
  })
})

describe('the admin cancel', () => {
  it('🚩 refuses an empty reason: the confirm button is disabled until one is typed', () => {
    const confirm = (reason: string) =>
      drawRunning(createElement(CancelForm, { job: VIEW.jobs[0], reason, onReason: () => {} })).match(
        /<button[^>]*data-cancel-confirm=""[^>]*>/,
      )![0]
    expect(confirm('')).toContain('disabled=""')
    expect(confirm('  ')).toContain('disabled=""')
    expect(confirm('Month-end')).not.toContain('disabled=""')
  })

  it('posts the trimmed reason to the admin door, and never posts a blank one', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    await runningReportsApi.cancel('01J/X', '  Month-end close  ')
    expect(post).toHaveBeenCalledWith('Reports/Admin/Jobs/01J%2FX/Cancel', { reason: 'Month-end close' })
    await expect(runningReportsApi.cancel('01J', '   ')).rejects.toThrow()
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('pauses and resumes a source through its door', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    await runningReportsApi.pause('Hana')
    await runningReportsApi.resume('Hana')
    expect(post.mock.calls).toEqual([
      ['Reports/Admin/Sources/Hana/Pause', {}],
      ['Reports/Admin/Sources/Hana/Resume', {}],
    ])
  })
})

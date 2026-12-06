import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { REPORT_JOBS_KEY, reportJobsApi, type ReportJob } from '@/core/reporting/api'
import { drawRail, seeded } from '@/core/reporting/test-render'
import { job } from '@/core/reporting/test-fixtures'
import { RunsBody } from './MyReportsPage'

// Ticket 4831: My reports & exports — both kinds on one list, newest first, each row's state (phase and live rows while
// running, the reason when failed, cut, removed, the lost grant) and its actions (Open, Download, Cancel, Run again).

afterEach(() => vi.restoreAllMocks())

const RUNS: ReportJob[] = [
  job({ jobId: 'R-RUN', status: 'Running', phase: 'Reading SAP', rowCount: 12000, canOpen: false, fileAvailable: false, processedTime: null }),
  job({ jobId: 'R-STOP', status: 'Running', cancelRequested: true, canOpen: false, fileAvailable: false, processedTime: null }),
  job({ jobId: 'R-WAIT', status: 'Waiting', rowCount: 0, canOpen: false, fileAvailable: false, processedTime: null }),
  job({ jobId: 'R-DONE', isCut: true, rowCount: 1000000 }),
  job({ jobId: 'R-LOST', canOpen: false }),
  job({ jobId: 'R-GONE', fileDeletedTime: '2027-01-05T02:00:00', fileAvailable: false, canOpen: false }),
  job({ jobId: 'R-FAIL', status: 'Failed', errorMessage: 'Timed out after 60 minutes.', canOpen: false, fileAvailable: false }),
  job({
    jobId: 'X-DONE', kind: 'Export', reportKey: 'DeliveryList', title: 'DeliveryList', canOpen: false, rowCount: 48213,
    parametersJson: '', fileName: 'DeliveryList_20261101-20261130.xlsx',
  }),
]

const draw = (runs: ReportJob[] = RUNS, lng: 'en' | 'ar' = 'en') =>
  drawRail(createElement(RunsBody), lng, seeded([[REPORT_JOBS_KEY, runs]]))

const row = (html: string, id: string) => {
  const m = html.match(new RegExp(`<tr[^>]*data-run="${id}"[\\s\\S]*?</tr>`))
  expect(m, id).not.toBeNull()
  return m![0]
}
const actions = (html: string, id: string) =>
  [...row(html, id).matchAll(/data-run-(open|download|cancel|again)=/g)].map((m) => m[1])

describe('My reports & exports', () => {
  it('lists both kinds, in the server’s order (newest first)', () => {
    const html = draw()
    expect([...html.matchAll(/data-run="([^"]+)"/g)].map((m) => m[1])).toEqual(RUNS.map((r) => r.jobId))
    expect(row(html, 'R-DONE')).toContain('data-run-kind="Report"')
    expect(row(html, 'X-DONE')).toContain('data-run-kind="Export"')
    // An export reads as its screen's name, with its range.
    expect(row(html, 'X-DONE')).toContain('Delivery Documents')
  })

  it('each state offers its actions', () => {
    const html = draw()
    expect(actions(html, 'R-RUN')).toEqual(['cancel'])
    expect(actions(html, 'R-STOP')).toEqual([])
    expect(row(html, 'R-STOP')).toContain('data-run-cancelling')
    expect(actions(html, 'R-WAIT')).toEqual(['cancel'])
    expect(actions(html, 'R-DONE')).toEqual(['open', 'download'])
    expect(actions(html, 'R-LOST')).toEqual([])
    expect(actions(html, 'R-GONE')).toEqual(['again'])
    expect(actions(html, 'R-FAIL')).toEqual(['again'])
    expect(actions(html, 'X-DONE')).toEqual(['download'])
  })

  it('a running run shows its phase and its rows so far; a failed one says why', () => {
    const html = draw()
    expect(row(html, 'R-RUN')).toContain('Running: Reading SAP')
    expect(row(html, 'R-RUN')).toContain('12,000 rows so far')
    expect(row(html, 'R-FAIL')).toContain('Timed out after 60 minutes.')
  })

  it('a cut run, a removed file and a lost grant each say so', () => {
    const html = draw()
    expect(row(html, 'R-DONE')).toContain('data-run-cut')
    expect(row(html, 'R-DONE')).toContain('1,000,000')
    expect(row(html, 'R-GONE')).toContain('data-run-removed')
    expect(row(html, 'R-LOST')).toContain('data-run-lost-grant')
    expect(row(html, 'R-LOST')).toContain('permission')
  })

  it('a report’s parameters read as one line', () => {
    expect(row(draw(), 'R-DONE')).toContain('2026-11-01')
  })

  it('in Arabic', () => {
    const html = draw(RUNS, 'ar')
    expect(row(html, 'R-FAIL')).toContain('فشل')
    expect(row(html, 'R-WAIT')).toContain('إلغاء')
    expect(row(html, 'R-GONE')).toContain('شغّل مرة أخرى')
  })

  it('nothing yet', () => {
    expect(draw([])).toContain('data-runs-none')
  })
})

describe('the doors', () => {
  it('cancel posts 4828’s cancel door (either kind, Waiting or Running)', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    await reportJobsApi.cancel('01J/X')
    expect(post).toHaveBeenCalledWith('Reports/Jobs/01J%2FX/Cancel', {})
  })

  it('run again posts the same report with the same parameters, in the background', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({})
    await reportJobsApi.runAgain(job(), 'ar')
    expect(post).toHaveBeenCalledWith('Reports/Jobs', {
      reportKey: 'AuditCashAndBank',
      parameters: { period: { from: '2026-11-01', to: '2026-11-30' } },
      language: 'ar',
      startedAs: 'Background',
    })
  })

  it('download takes a report’s Excel and an export’s file from their own doors', async () => {
    const blob = vi.spyOn(api, 'blob').mockResolvedValue({ blob: new Blob(), filename: 'x.xlsx' })
    await reportJobsApi.file(job({ jobId: 'R1' }))
    await reportJobsApi.file(job({ jobId: 'X1', kind: 'Export' }))
    expect(blob.mock.calls.map((c) => c[0])).toEqual(['Reports/Jobs/R1/Excel', 'InquiryExport/Jobs/X1/File'])
  })

  it('the table page sends the grid’s sort and filter models as JSON, and nothing when there are none', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({})
    await reportJobsApi.page('J', 'lines', { start: 0, end: 200, sort: [], filter: {} })
    await reportJobsApi.page('J', 'lines', {
      start: 200, end: 400, sort: [{ colId: 'amount', sort: 'desc' }], filter: { store: { filterType: 'text', type: 'equals', filter: 'S001' } },
    })
    expect(get.mock.calls).toEqual([
      ['Reports/Jobs/J/Tables/lines', { start: 0, end: 200 }],
      ['Reports/Jobs/J/Tables/lines', {
        start: 200, end: 400, sort: '[{"colId":"amount","sort":"desc"}]',
        filter: '{"store":{"filterType":"text","type":"equals","filter":"S001"}}',
      }],
    ])
  })
})

// Ticket 4834: what an admin did to my run — a cancel says why, and a run held by a paused source says so.
describe('My reports & exports — an administrator’s hand', () => {
  it('a run an admin cancelled shows the admin’s reason, in both languages', () => {
    const cancelled = job({
      jobId: 'R-ADM', status: 'Cancelled', cancelReason: 'Month-end close: run it by month', canOpen: false, fileAvailable: false,
    })
    expect(row(draw([cancelled]), 'R-ADM')).toContain('Cancelled by an administrator: Month-end close: run it by month')
    expect(row(draw([cancelled], 'ar'), 'R-ADM')).toContain('Month-end close: run it by month')
  })

  it('a waiting run needing a paused source says it is paused by an administrator; others do not', () => {
    const held = job({ jobId: 'R-HELD', status: 'Waiting', pausedSources: ['Hana'], canOpen: false, fileAvailable: false, processedTime: null })
    const free = job({ jobId: 'R-FREE', status: 'Waiting', pausedSources: [], canOpen: false, fileAvailable: false, processedTime: null })
    const html = draw([held, free])
    expect(row(html, 'R-HELD')).toContain('data-run-paused=')
    expect(row(html, 'R-HELD')).toContain('paused by an administrator')
    expect(row(html, 'R-FREE')).not.toContain('data-run-paused=')
    expect(row(draw([held], 'ar'), 'R-HELD')).toContain('data-run-paused=')
  })
})

// Review fix (spec 4822, "Concurrency"): a waiting run says what it waits for — its full sources' slots and the runs
// queued before it — beside the admin's pause; a run waiting on nothing in particular says nothing more.
describe('a waiting run', () => {
  const waiting = (over: Partial<ReportJob>) =>
    job({ status: 'Waiting', rowCount: 0, canOpen: false, fileAvailable: false, processedTime: null, ...over })

  it('names each full source’s slots and the runs ahead of it', () => {
    const busy = waiting({ jobId: 'R-Q', waitingFor: [{ source: 'HANA', busy: 2, slots: 2 }], runsAhead: 1 })
    const two = waiting({
      jobId: 'R-Q2',
      waitingFor: [{ source: 'HANA', busy: 2, slots: 2 }, { source: 'POS', busy: 3, slots: 3 }],
      runsAhead: 0,
    })
    const free = waiting({ jobId: 'R-F', waitingFor: [], runsAhead: 0 })
    const html = draw([busy, two, free])
    expect(row(html, 'R-Q').replace(/[⁦-⁩]/g, '')).toContain('HANA: 2 of 2 slots busy · 1 run ahead of you')
    expect(row(html, 'R-Q2').replace(/[⁦-⁩]/g, '')).toContain('HANA: 2 of 2 slots busy · POS: 3 of 3 slots busy')
    expect(row(html, 'R-Q2')).not.toContain('ahead of you')
    expect(row(html, 'R-F')).not.toContain('data-run-waiting-for=')
    expect(row(draw([waiting({ jobId: 'R-A', waitingFor: [], runsAhead: 3 })]), 'R-A')).toContain('3 runs ahead of you')
    expect(row(draw([busy], 'ar'), 'R-Q')).toContain('data-run-waiting-for=')
  })
})

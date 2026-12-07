import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import { permissionsOf } from '@/core/permissions'
import type { ReportJob } from '@/core/reporting/api'
import { job } from '@/core/reporting/test-fixtures'
import { canAuditReportRuns } from './access'
import { AUDIT_DOORS, auditSearchKey, reportAuditApi } from './api'
import { auditActions, EMPTY_AUDIT_FILTERS, searchParams } from './audit-model'
import { AuditBody } from './ReportAuditPage'
import { drawAudit, seeded } from './test-render'

// Ticket 4833: Report runs (audit) — every user's runs, searched by user, report, kind, requested days, status, job
// number and the text of the parameters; a finished report opens in the viewer through the audit doors (each open and
// download logged under the auditor on the server); the auditor never cancels; hidden until ReportJobAudit:03 is held.

afterEach(() => vi.restoreAllMocks())

const RUNS: ReportJob[] = [
  job({ jobId: 'A-DONE', requestedBy: 'ALICE', parametersJson: '{"stores":["B012"]}' }),
  job({ jobId: 'A-RUN', requestedBy: 'BOB', status: 'Running', canOpen: false, fileAvailable: false, processedTime: null }),
  job({ jobId: 'A-GONE', requestedBy: 'BOB', fileDeletedTime: '2027-01-05T02:00:00', fileAvailable: false, canOpen: false }),
  job({
    jobId: 'A-EXP', requestedBy: 'CAROL', kind: 'Export', reportKey: 'DeliveryList', title: 'DeliveryList', canOpen: false,
    parametersJson: '', fileName: 'DeliveryList_20261101-20261130.xlsx',
  }),
]

const draw = (lng: 'en' | 'ar' = 'en') =>
  drawAudit(createElement(AuditBody), lng, seeded([[auditSearchKey(EMPTY_AUDIT_FILTERS), RUNS]]))

const row = (html: string, id: string) => {
  const m = html.match(new RegExp(`<tr[^>]*data-audit-run="${id}"[\\s\\S]*?</tr>`))
  expect(m, id).not.toBeNull()
  return m![0]
}

describe('the audit search filters', () => {
  it('sends only the filters given, trimmed, under the door’s names', () => {
    expect(searchParams(EMPTY_AUDIT_FILTERS)).toEqual({})
    expect(
      searchParams({
        user: ' alice ', reportKey: 'AuditCashAndBank', kind: 'Report', from: '2026-11-15', to: '2026-11-15',
        status: 'Done', jobNumber: ' 261115 ', text: ' B012 ',
      }),
    ).toEqual({
      user: 'alice', reportKey: 'AuditCashAndBank', kind: 'Report', from: '2026-11-15', to: '2026-11-15',
      status: 'Done', jobNumber: '261115', text: 'B012',
    })
    expect(searchParams({ ...EMPTY_AUDIT_FILTERS, text: '   ', kind: '' })).toEqual({})
  })

  it('a different search is a different cache entry', () => {
    expect(auditSearchKey({ ...EMPTY_AUDIT_FILTERS, text: 'B012' })).not.toEqual(auditSearchKey(EMPTY_AUDIT_FILTERS))
    expect(auditSearchKey({ ...EMPTY_AUDIT_FILTERS, text: ' B012 ' })).toEqual(auditSearchKey({ ...EMPTY_AUDIT_FILTERS, text: 'B012' }))
  })

  it('calls the audit search door', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue([])
    await reportAuditApi.search({ ...EMPTY_AUDIT_FILTERS, user: 'ALICE', text: 'B012' })
    expect(get).toHaveBeenCalledWith('Reports/Audit/Jobs', { user: 'ALICE', text: 'B012' })
  })
})

describe('the Report runs (audit) page', () => {
  it('offers every filter of story 44', () => {
    const html = draw()
    for (const f of ['user', 'reportKey', 'kind', 'from', 'to', 'status', 'jobNumber', 'text'])
      expect(html, f).toContain(`data-audit-filter="${f}"`)
  })

  it('lists every user’s runs with who asked for them', () => {
    const html = draw()
    expect([...html.matchAll(/data-audit-run="([^"]+)"/g)].map((m) => m[1])).toEqual(RUNS.map((r) => r.jobId))
    expect(row(html, 'A-DONE')).toContain('ALICE')
    expect(row(html, 'A-DONE')).toContain('B012')
    expect(row(html, 'A-EXP')).toContain('CAROL')
  })

  it('opens and downloads any finished result, and never cancels', () => {
    const html = draw()
    const acts = (id: string) => [...row(html, id).matchAll(/data-audit-(open|download|cancel)=/g)].map((m) => m[1])
    expect(acts('A-DONE')).toEqual(['open', 'download'])
    expect(row(html, 'A-DONE')).toContain('href="/reporting/audit/A-DONE"')
    expect(acts('A-RUN')).toEqual([])
    expect(acts('A-GONE')).toEqual([])
    expect(acts('A-EXP')).toEqual(['download'])
    expect(html).not.toContain('data-run-cancel')
    expect(auditActions(RUNS[1])).toEqual({ open: false, download: false })
  })

  it('speaks Arabic', () => {
    expect(draw('ar')).toContain('سجل تشغيل التقارير')
  })

  it('🚩 hidden until ReportJobAudit:03 is held', () => {
    expect(canAuditReportRuns(permissionsOf({ screens: ['ReportJobAudit:03'] }))).toBe(true)
    expect(canAuditReportRuns(permissionsOf({ screens: ['ReportJobAdmin:03', 'AuditCashAndBank:03'] }))).toBe(false)
    expect(canAuditReportRuns(permissionsOf({ screens: [] }))).toBe(false)
  })
})

describe('the audit doors the viewer reads through', () => {
  it('detail, page and file go to Reports/Audit/*, under their own cache entry', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({})
    const blob = vi.spyOn(api, 'blob').mockResolvedValue({ blob: new Blob(), filename: 'x.xlsx' })
    await AUDIT_DOORS.detail('J/1')
    await AUDIT_DOORS.page('J/1', 'lines', { start: 0, end: 100, sort: [{ colId: 'day', sort: 'asc' }] })
    await AUDIT_DOORS.file({ jobId: 'J/1', kind: 'Export' })
    expect(get).toHaveBeenCalledWith('Reports/Audit/Jobs/J%2F1')
    expect(get).toHaveBeenCalledWith('Reports/Audit/Jobs/J%2F1/Tables/lines', {
      start: 0, end: 100, sort: JSON.stringify([{ colId: 'day', sort: 'asc' }]),
    })
    expect(blob).toHaveBeenCalledWith('Reports/Audit/Jobs/J%2F1/Excel')
    expect(AUDIT_DOORS.key('J1')).not.toEqual(['reporting', 'job', 'J1'])
  })
})

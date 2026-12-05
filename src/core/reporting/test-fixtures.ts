/** Test-only fixtures for the report rail's client (ticket 4831). Not imported by app code. */
import type { ReportJob } from './api'

export const job = (over: Partial<ReportJob> = {}): ReportJob => ({
  jobId: 'J1',
  jobNumber: '261205-101500-001',
  kind: 'Report',
  reportKey: 'AuditCashAndBank',
  title: 'Audit: Cash & Bank',
  fromDate: '2026-11-01T00:00:00',
  toDate: '2026-11-30T00:00:00',
  parametersJson: '{"period":{"from":"2026-11-01","to":"2026-11-30"}}',
  status: 'Done',
  phase: '',
  logicVersion: '1.0.0.0+r1',
  startedAs: 'Background',
  rowCount: 1250,
  isCut: false,
  fileName: 'AuditCashAndBank_261205-101500-001_J1.xlsx',
  fileAvailable: true,
  fileDeletedTime: null,
  addedTime: '2026-12-05T10:15:00',
  startedTime: '2026-12-05T10:15:02',
  processedTime: '2026-12-05T10:17:40',
  errorMessage: '',
  canOpen: true,
  ...over,
})

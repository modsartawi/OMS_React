/**
 * Report runs (audit)'s doors (BackOffice spec 4822, ticket 4833) — every route requires `ReportJobAudit:03` (a bare 403
 * without it), and none is owner-scoped:
 *
 * - `GET Reports/Audit/Jobs?user=&reportKey=&kind=&from=&to=&status=&jobNumber=&text=` → every user's runs, newest first
 * - `GET Reports/Audit/Jobs/{jobId}` → the detail with its access log; a finished report's open is LOGGED under the auditor
 * - `GET Reports/Audit/Jobs/{jobId}/Tables/{tableKey}` → a page (never logged)
 * - `GET Reports/Audit/Jobs/{jobId}/Excel` → the file of either kind, LOGGED under the auditor
 *
 * There is no audit cancel.
 */
import { api } from '@/core/api'
import { pageParams, type ReportCellValue, type ReportJob, type ReportJobDetail, type ReportTablePage, type ResultDoors } from '@/core/reporting/api'
import { searchParams, type AuditFilters } from './audit-model'

const id = (jobId: string) => encodeURIComponent(jobId)

export const auditSearchKey = (filters: AuditFilters) => ['reporting', 'audit', 'search', searchParams(filters)] as const

export const reportAuditApi = {
  search(filters: AuditFilters): Promise<ReportJob[]> {
    return api.get<ReportJob[]>('Reports/Audit/Jobs', searchParams(filters))
  },
}

/** The result viewer's doors for an auditor: the same viewer, every open and download logged under the auditor. */
export const AUDIT_DOORS: ResultDoors = {
  key: (jobId) => ['reporting', 'audit', 'job', jobId] as const,
  detail: (jobId) => api.get<ReportJobDetail>(`Reports/Audit/Jobs/${id(jobId)}`),
  page: (jobId, tableKey, q) =>
    api.get<ReportTablePage>(`Reports/Audit/Jobs/${id(jobId)}/Tables/${encodeURIComponent(tableKey)}`, pageParams(q)),
  values: (jobId, tableKey, column) =>
    api.get<ReportCellValue[]>(
      `Reports/Audit/Jobs/${id(jobId)}/Tables/${encodeURIComponent(tableKey)}/Values/${encodeURIComponent(column)}`,
    ),
  file: (job) => api.blob(`Reports/Audit/Jobs/${id(job.jobId)}/Excel`),
}

export const AUDIT_PATH = '/reporting/audit'
export const auditResultPath = (jobId: string) => `${AUDIT_PATH}/${encodeURIComponent(jobId)}`

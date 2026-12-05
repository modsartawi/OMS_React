/**
 * The report rail's run doors (BackOffice spec 4822; this client is ticket 4831). Shared by **My reports & exports**, the
 * result viewer (which the audit page, 4833, reuses) and the shell's run poll, so it lives in `core/`.
 *
 * Every door is owner-scoped and cookie-session only. Refusals are the 400 envelope with `errors[0].errorCode`
 * `RPTJ-000nn` (`apiErrorCode`); the two table doors answer **410 Gone** (`RPTJ-00010`) once a result is swept, and the
 * Excel door a bare 404 when the result is not the caller's to open (not theirs, not finished, or the run grant lost).
 *
 * - `GET  Reports/Jobs` → {@link ReportJob}[]: both kinds (reports and inquiry exports), newest first
 * - `GET  Reports/Jobs/{jobId}` → {@link ReportJobDetail}: the job, its tables with their schema, the Parameters sheet
 * - `GET  Reports/Jobs/{jobId}/Tables/{tableKey}?start=&end=&sort=&filter=` → {@link ReportTablePage}
 * - `GET  Reports/Jobs/{jobId}/Excel` → the XLSX
 * - `GET  InquiryExport/Jobs/{jobId}/File` → an export's XLSX
 * - `POST Reports/Jobs/{jobId}/Cancel` → ticket 4828: cancels my job of either kind — Waiting is Cancelled at once,
 *   Running answers still Running with `cancelRequested` (its worker stops it at the next heartbeat); `RPTJ` NotCancellable
 *   once finished
 * - `POST Reports/Jobs` → run a report again with a past run's parameters
 */
import { api, type FileResponse } from '@/core/api'

/** A text in both languages, as the report definitions carry it. */
export interface ReportText {
  en: string
  ar: string
}

export type ReportJobKind = 'Report' | 'Export'
export type ReportJobStatus = 'Waiting' | 'Running' | 'Done' | 'Failed' | 'Cancelled'

/** One job of either kind as its owner sees it. Times are local wall-clock ISO stamps. */
export interface ReportJob {
  jobId: string
  jobNumber: string
  kind: ReportJobKind
  /** The report's key; an export's screen key. */
  reportKey: string
  /** The report's title in the run's language; the screen key for an export. */
  title: string
  fromDate: string | null
  toDate: string | null
  /** The parameters as stored (normalised), a JSON object keyed by parameter key. */
  parametersJson: string
  status: ReportJobStatus
  /** A running report's phase text ("Reading SAP…"). */
  phase: string
  logicVersion: string
  startedAs: string
  rowCount: number
  isCut: boolean
  fileName: string
  fileAvailable: boolean
  fileDeletedTime: string | null
  addedTime: string
  startedTime: string | null
  processedTime: string | null
  errorMessage: string
  /** The result opens in the viewer: a finished report, kept, whose run grant the caller still holds. */
  canOpen: boolean
  /** A cancel was asked for (ticket 4828): a Running job with it set is being stopped. */
  cancelRequested?: boolean
  /** An admin's reason (ticket 4834); empty for the owner's own cancel. */
  cancelReason?: string
  /** Ticket 4834: a Waiting run's sources an admin paused — it waits "paused by an administrator" until resumed. */
  pausedSources?: string[]
}

export interface ReportColumnSchema {
  key: string
  header: ReportText
  type: 'Text' | 'Number' | 'Date' | 'DateTime'
  scale: number
  /** `sum` or empty. */
  total: string
  highlightNonZero: boolean
  group: ReportText | null
}

export interface ReportTableSchema {
  key: string
  title: ReportText
  isSummary: boolean
  frozen: number
  columns: ReportColumnSchema[]
}

export interface ReportJobTable {
  key: string
  ordinal: number
  rowCount: number
  isCut: boolean
  /** The table as the run wrote it; null when the server no longer knows it. */
  schema: ReportTableSchema | null
}

export interface ReportJobDetail {
  job: ReportJob
  tables: ReportJobTable[]
  /** The Parameters side sheet: the Excel's Parameters sheet, line for line. */
  parameters: { label: string; value: string }[]
}

/** One page of one table, plus the whole table's count and totals and, when filtered, the filtered ones. */
export interface ReportTablePage {
  tableKey: string
  start: number
  totalCount: number
  isCut: boolean
  /** "Total", or "Total (of these rows)" for a cut table, in the run's language. */
  totalLabel: string
  rows: Record<string, unknown>[]
  totals: Record<string, number>
  filteredCount: number | null
  filteredTotals: Record<string, number> | null
}

export interface ReportTableQuery {
  start: number
  end: number
  /** AG Grid's sort model. */
  sort?: { colId: string; sort: 'asc' | 'desc' | null | undefined }[]
  /** AG Grid's filter model. */
  filter?: Record<string, unknown>
}

/** The caller's runs, both kinds: My reports & exports and the shell's poll share this one cache entry. */
export const REPORT_JOBS_KEY = ['reporting', 'jobs'] as const
export const reportJobKey = (jobId: string) => ['reporting', 'job', jobId] as const

const id = (jobId: string) => encodeURIComponent(jobId)

export const reportJobsApi = {
  mine(): Promise<ReportJob[]> {
    return api.get<ReportJob[]>('Reports/Jobs')
  },
  detail(jobId: string): Promise<ReportJobDetail> {
    return api.get<ReportJobDetail>(`Reports/Jobs/${id(jobId)}`)
  },
  page(jobId: string, tableKey: string, q: ReportTableQuery): Promise<ReportTablePage> {
    const params: Record<string, unknown> = { start: q.start, end: q.end }
    if (q.sort && q.sort.length > 0) params.sort = JSON.stringify(q.sort)
    if (q.filter && Object.keys(q.filter).length > 0) params.filter = JSON.stringify(q.filter)
    return api.get<ReportTablePage>(`Reports/Jobs/${id(jobId)}/Tables/${encodeURIComponent(tableKey)}`, params)
  },
  /** The file of either kind: a report's Excel, or an export's XLSX. */
  file(job: Pick<ReportJob, 'jobId' | 'kind'>): Promise<FileResponse> {
    return job.kind === 'Report'
      ? api.blob(`Reports/Jobs/${id(job.jobId)}/Excel`)
      : api.blob(`InquiryExport/Jobs/${id(job.jobId)}/File`)
  },
  cancel(jobId: string): Promise<unknown> {
    return api.post<unknown>(`Reports/Jobs/${id(jobId)}/Cancel`, {})
  },
  runAgain(job: Pick<ReportJob, 'reportKey' | 'parametersJson'>, language: 'en' | 'ar'): Promise<ReportJob> {
    let parameters: unknown = {}
    try {
      parameters = JSON.parse(job.parametersJson || '{}')
    } catch {
      parameters = {}
    }
    return api.post<ReportJob>('Reports/Jobs', {
      reportKey: job.reportKey,
      parameters,
      language,
      startedAs: 'Background',
    })
  },
}

/** Where a run is followed and opened (the one page; the old My exports addresses redirect here). */
export const MY_RUNS_PATH = '/reporting/runs'
export const runResultPath = (jobId: string) => `${MY_RUNS_PATH}/${encodeURIComponent(jobId)}`

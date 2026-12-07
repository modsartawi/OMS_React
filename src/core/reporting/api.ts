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
 *
 * The viewer reads a result through a {@link ResultDoors}: the owner's ({@link OWNER_DOORS}, these doors) by default, or
 * the auditor's `Reports/Audit/*` doors (ticket 4833, which pass their own). Each detail read is ONE logged open on the
 * server (`ReportJobAccess`), so the viewer reads it once and never refetches it on its own.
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
  /** Who asked for the run (ticket 4833: the auditor's search shows every user's). */
  requestedBy?: string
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
  /** Review fix (spec 4822): a Waiting run's sources whose every slot is busy — what it waits for. */
  waitingFor?: ReportSourceLoad[]
  /** Review fix (spec 4822): the runs queued before this Waiting one on a source it waits for. */
  runsAhead?: number
}

/** One source's load as a waiting run sees it: `busy` of its `slots` taken. */
export interface ReportSourceLoad {
  source: string
  busy: number
  slots: number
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
  /** BackOffice 4919: the table's drill-down into another report's form; null / absent for none. */
  drillDown?: ReportDrillDown | null
  /** BackOffice 4920: the table's link inside the same result (a row narrows another tab); null / absent for none. */
  link?: ReportTableLink | null
}

/**
 * BackOffice 4920 (spec 4915): a result table's **link inside the same result** — clicking a row sets `targetTable`'s
 * grid filter on `targetColumn` to the row's `column` value and switches to that tab. The server checks the declaration
 * (both tables and columns exist, the columns share a type) when it builds its catalogue.
 */
export interface ReportTableLink {
  /** The clicked table's column whose value narrows the target. */
  column: string
  /** The target table's key, in the same result. */
  targetTable: string
  /** The target table's column the value filters. */
  targetColumn: string
}

/**
 * BackOffice 4919 (spec 4915): a result table's **drill-down** — a row's link to another report's run form, filled from
 * that row. The server checks every declaration against the registered reports when it builds its catalogue, and resolves
 * each target parameter's kind, so the viewer builds the console address (4918) without reading the target's definition.
 */
export interface ReportDrillDown {
  /** The target report's key. */
  targetReport: string
  /** The row action's label. */
  label: ReportText
  values: ReportDrillDownValue[]
}

/** One target parameter's value: the row's `column`, or the fixed `value` (a flag `1`/`0`, a choice's option, a
 * comma-separated code list). */
export interface ReportDrillDownValue {
  parameter: string
  kind: 'dateRange' | 'codeList' | 'flag' | 'choice'
  column: string | null
  value: string | null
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
  /** Ticket 4833: every open of the result, oldest first — a grid open or an Excel download, by its owner or an auditor. */
  access?: ReportJobAccess[]
}

/** One open of a run's result, as the server logged it. */
export interface ReportJobAccess {
  userId: string
  via: 'Grid' | 'Excel'
  accessTime: string
}

/** One page of one table, plus the whole table's count and totals and, when filtered, the filtered ones. */
/** One distinct value of a key column (the set filter's list); an empty cell is null. */
export type ReportCellValue = string | number | null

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

export type ReportMode = 'Quick' | 'Heavy'
export type ReportRunStatus = 'Waiting' | 'Running' | 'Done' | 'Failed' | 'Cancelled'

export interface CatalogueFolder {
  folderId: string
  /** Null for a top folder (the tree is two levels deep). */
  parentFolderId: string | null
  name: string
  /** The names from the top joined by `/` — searched with a report's title and purpose. */
  path: string
  /** Runnable reports in it and its subfolders. */
  reportCount: number
}

/** One run as the console lists it. Times are local wall-clock ISO stamps. */
export interface ReportRun {
  jobId: string
  jobNumber: string
  reportKey: string
  title: ReportText
  status: ReportRunStatus
  startedAs: 'Display' | 'Background'
  rowCount: number
  isCut: boolean
  parametersJson: string
  addedTime: string
  processedTime: string | null
}

export interface CatalogueReport {
  key: string
  title: ReportText
  purpose: ReportText
  mode: ReportMode
  folderId: string
  favourite: boolean
  /** The caller's latest run ("you ran …"), null when never. */
  lastRun: ReportRun | null
}

export interface ReportCatalogue {
  /** The rail is on. Off: every list is empty. */
  enabled: boolean
  folders: CatalogueFolder[]
  reports: CatalogueReport[]
  /** Starred report keys, newest first. */
  favourites: string[]
  recentRuns: ReportRun[]
  waitingCount: number
  maxWaiting: number
}

/**
 * The catalogue door's ONE cache entry and ONE read (`GET Reports/Catalogue`). The reporting console lists it; the result
 * viewer (BackOffice 4919) reads only its runnable report keys, to show a drill-down whose target the user may run; the
 * folders admin invalidates it after a re-filing. One key with one fetcher, so whichever screen reads first fills the
 * entry with the shape every other reader expects.
 */
export const REPORT_CATALOGUE_KEY = ['reporting', 'catalogue'] as const

export const reportCatalogueApi = {
  catalogue(): Promise<ReportCatalogue> {
    return api.get<ReportCatalogue>('Reports/Catalogue')
  },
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
  /** A key column's distinct values (the viewer's set filter), capped by the server. */
  values(jobId: string, tableKey: string, column: string): Promise<ReportCellValue[]> {
    return api.get<ReportCellValue[]>(
      `Reports/Jobs/${id(jobId)}/Tables/${encodeURIComponent(tableKey)}/Values/${encodeURIComponent(column)}`,
    )
  },
  page(jobId: string, tableKey: string, q: ReportTableQuery): Promise<ReportTablePage> {
    return api.get<ReportTablePage>(`Reports/Jobs/${id(jobId)}/Tables/${encodeURIComponent(tableKey)}`, pageParams(q))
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

/**
 * The doors the result viewer reads one run through (ticket 4833): the owner's below, or the auditor's. `key` is the
 * detail's cache entry — distinct per door set, so an auditor's open and the owner's never share one.
 */
export interface ResultDoors {
  key(jobId: string): readonly unknown[]
  detail(jobId: string): Promise<ReportJobDetail>
  page(jobId: string, tableKey: string, q: ReportTableQuery): Promise<ReportTablePage>
  /** A key column's distinct values: the set filter's list. */
  values(jobId: string, tableKey: string, column: string): Promise<ReportCellValue[]>
  file(job: Pick<ReportJob, 'jobId' | 'kind'>): Promise<FileResponse>
}

/** The caller's own runs: the owner-scoped doors. */
export const OWNER_DOORS: ResultDoors = {
  key: reportJobKey,
  detail: (jobId) => reportJobsApi.detail(jobId),
  page: (jobId, tableKey, q) => reportJobsApi.page(jobId, tableKey, q),
  values: (jobId, tableKey, column) => reportJobsApi.values(jobId, tableKey, column),
  file: (job) => reportJobsApi.file(job),
}

/** The table-page door's query string (shared by the owner's and the auditor's door). */
export function pageParams(q: ReportTableQuery): Record<string, unknown> {
  const params: Record<string, unknown> = { start: q.start, end: q.end }
  if (q.sort && q.sort.length > 0) params.sort = JSON.stringify(q.sort)
  if (q.filter && Object.keys(q.filter).length > 0) params.filter = JSON.stringify(q.filter)
  return params
}

/** Where a run is followed and opened (the one page; the old My exports addresses redirect here). */
export const MY_RUNS_PATH = '/reporting/runs'
export const runResultPath = (jobId: string) => `${MY_RUNS_PATH}/${encodeURIComponent(jobId)}`

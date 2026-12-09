/**
 * The reporting console's doors (BackOffice spec 4822, ticket 4830). Cookie-session only. Every report is invisible
 * until its run grant (`BackOfficeScreen[runController, 03]`) is held: the catalogue lists only runnable reports and only
 * the folders holding one, and the definition door refuses the rest (`RPTJ-00003`). A run is requested through the
 * rail's `POST Reports/Jobs`, which checks the grant again. Refusals are the 400 envelope, `errors[0].errorCode`
 * `RPTJ-000nn` (`apiErrorCode`).
 *
 * - `GET Reports/Catalogue` → {@link ReportCatalogue} (`reportCatalogueApi`, in `core/reporting`)
 * - `GET Reports/Definitions/{reportKey}` → {@link ReportDefinition}
 * - `PUT` / `DELETE Reports/Favourites/{reportKey}` → star / un-star
 * - `POST Reports/Jobs` → the queued run
 */
import { api } from '@/core/api'
import type { ReportMode, ReportRun, ReportText } from '@/core/reporting/api'

// The catalogue's shape, key and read live in `core/reporting` (one cache entry, one fetcher, shared with the result viewer).
export {
  REPORT_CATALOGUE_KEY,
  reportCatalogueApi,
  type CatalogueFolder,
  type CatalogueReport,
  type ReportCatalogue,
  type ReportMode,
  type ReportRun,
  type ReportRunStatus,
  type ReportText,
} from '@/core/reporting/api'

export type ReportParameterKind = 'dateRange' | 'flag' | 'choice' | 'codeList' | 'constant' | 'pastedRows'

/** pastedRows: one column of the pasted rows (BackOffice 5010), in paste order. */
export interface ReportPastedColumnSchema {
  key: string
  label: ReportText
  required: boolean
  /** The longest value the column takes; 0 = no limit. */
  maxLength: number
}

export interface ReportParameterSchema {
  key: string
  kind: ReportParameterKind
  label: ReportText
  required: boolean
  /** dateRange: the longest span, both ends inclusive; 0 = no limit. */
  maxDays: number
  /** choice: the allowed values. */
  options: string[]
  /** constant: the fixed value. */
  value: string
  /** flag: forced on while every one of these code lists is empty; empty = never forced. */
  forcedWhenEmpty: string[]
  forcedReason: ReportText | null
  /** flag: starts ticked, and the user may untick it (BackOffice 4917). Absent from an older server = unticked. */
  defaultOn?: boolean
  /** pastedRows (oms-react 1070, BackOffice 5010): the columns each pasted row carries. Only this kind sends it. */
  columns?: ReportPastedColumnSchema[]
  /** pastedRows: the most rows one run takes. Only this kind sends it. */
  maxRows?: number
}

export interface ReportColumnSchema {
  key: string
  header: ReportText
  type: 'Text' | 'Number' | 'Date' | 'DateTime'
  scale: number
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

export interface ReportDefinition {
  key: string
  title: ReportText
  purpose: ReportText
  mode: ReportMode
  sources: string[]
  revision: number
  folderId: string
  /** The breadcrumb, top folder first. */
  folderPath: { folderId: string; name: string }[]
  favourite: boolean
  parameters: ReportParameterSchema[]
  tables: ReportTableSchema[]
  waitingCount: number
  maxWaiting: number
  /** Ticket 4832: seconds the page waits on a Display before it moves to the background (`Reporting:DisplayWaitSeconds`). */
  displayWaitSeconds: number
  /** The caller's runs of this report, newest first. */
  runs: ReportRun[]
}

/** `POST Reports/Jobs`' body: `parameters` is the form's object keyed by parameter key. */
export interface ReportRunRequest {
  reportKey: string
  parameters: Record<string, unknown>
  language: 'en' | 'ar'
  startedAs: 'Background' | 'Display'
}

export const reportDefinitionKey = (reportKey: string) => ['reporting', 'definition', reportKey] as const

export const reportingConsoleApi = {
  definition(reportKey: string): Promise<ReportDefinition> {
    return api.get<ReportDefinition>(`Reports/Definitions/${encodeURIComponent(reportKey)}`)
  },
  favourite(reportKey: string, on: boolean): Promise<unknown> {
    const path = `Reports/Favourites/${encodeURIComponent(reportKey)}`
    return on ? api.put<unknown>(path, {}) : api.del<unknown>(path)
  },
  run(body: ReportRunRequest): Promise<ReportRun> {
    return api.post<ReportRun>('Reports/Jobs', body)
  },
}

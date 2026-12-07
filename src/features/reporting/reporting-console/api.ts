/**
 * The reporting console's doors (BackOffice spec 4822, ticket 4830). Cookie-session only. Every report is invisible
 * until its run grant (`BackOfficeScreen[runController, 03]`) is held: the catalogue lists only runnable reports and only
 * the folders holding one, and the definition door refuses the rest (`RPTJ-00003`). A run is requested through the
 * rail's `POST Reports/Jobs`, which checks the grant again. Refusals are the 400 envelope, `errors[0].errorCode`
 * `RPTJ-000nn` (`apiErrorCode`).
 *
 * - `GET Reports/Catalogue` → {@link ReportCatalogue}
 * - `GET Reports/Definitions/{reportKey}` → {@link ReportDefinition}
 * - `PUT` / `DELETE Reports/Favourites/{reportKey}` → star / un-star
 * - `POST Reports/Jobs` → the queued run
 */
import { api } from '@/core/api'

/** A text in both languages, as the report definitions carry it. */
export interface ReportText {
  en: string
  ar: string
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

export type ReportParameterKind = 'dateRange' | 'flag' | 'choice' | 'codeList' | 'constant'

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

export const REPORT_CATALOGUE_KEY = ['reporting', 'catalogue'] as const
export const reportDefinitionKey = (reportKey: string) => ['reporting', 'definition', reportKey] as const

export const reportingConsoleApi = {
  catalogue(): Promise<ReportCatalogue> {
    return api.get<ReportCatalogue>('Reports/Catalogue')
  },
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

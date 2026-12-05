/**
 * The Folders & permissions doors (BackOffice spec 4822, ticket 4835). Cookie-session only, every route behind
 * `BackOfficeScreen[ReportJobAdmin, 03]` (a bare 403 without it). Filing only: folders carry NO permission — who sees a
 * report stays its own run grant, listed here read-only. Refusals are the 400 envelope, `errors[0].errorCode`
 * `RPTF-0000n` (`apiErrorCode`): 1 unknown folder, 2 a third level, 3 a blank or over-long name, 4 a sibling has that
 * name, 5 unknown report.
 *
 * - `GET  Reports/Admin/Folders` → {@link ReportFolderAdminView}
 * - `POST Reports/Admin/Folders` `{ parentFolderId, name }` → the new folder
 * - `PUT  Reports/Admin/Folders/{folderId}` `{ name }` → renamed
 * - `POST Reports/Admin/Folders/{folderId}/Move` `{ parentFolderId }` → moved (null = the top)
 * - `PUT  Reports/Admin/Placements/{reportKey}` `{ folderId }` → the report re-filed
 */
import { api } from '@/core/api'

export interface ReportText {
  en: string
  ar: string
}

export interface AdminFolder {
  folderId: string
  /** Null for a top folder (two levels deep). */
  parentFolderId: string | null
  name: string
  /** The names from the top joined by `/`. */
  path: string
  /** Reports filed directly in it (every report, whoever may run it). */
  reportCount: number
}

export interface AdminReport {
  key: string
  title: ReportText
  mode: 'Quick' | 'Heavy'
  /** The definition's own folder, as declared. */
  defaultFolder: string
  folderId: string
  /** The run grant, read-only: `BackOfficeScreen[runController, runCommand]`. */
  runController: string
  runCommand: string
}

export interface ReportFolderAdminView {
  folders: AdminFolder[]
  reports: AdminReport[]
}

export const REPORT_FOLDERS_KEY = ['reporting', 'folders-admin'] as const

/**
 * The console's catalogue query key (`reporting-console/api.ts`), spelled here because features never import features:
 * a re-filing invalidates it so the console shows the report under its new folder at once.
 */
export const CONSOLE_CATALOGUE_KEY = ['reporting', 'catalogue'] as const

const folderPath = (folderId: string) => `Reports/Admin/Folders/${encodeURIComponent(folderId)}`

export const reportFoldersApi = {
  list(): Promise<ReportFolderAdminView> {
    return api.get<ReportFolderAdminView>('Reports/Admin/Folders')
  },
  create(parentFolderId: string | null, name: string): Promise<AdminFolder> {
    return api.post<AdminFolder>('Reports/Admin/Folders', { parentFolderId, name })
  },
  rename(folderId: string, name: string): Promise<AdminFolder> {
    return api.put<AdminFolder>(folderPath(folderId), { name })
  },
  move(folderId: string, parentFolderId: string | null): Promise<AdminFolder> {
    return api.post<AdminFolder>(`${folderPath(folderId)}/Move`, { parentFolderId })
  },
  refile(reportKey: string, folderId: string): Promise<AdminReport> {
    return api.put<AdminReport>(`Reports/Admin/Placements/${encodeURIComponent(reportKey)}`, { folderId })
  },
}

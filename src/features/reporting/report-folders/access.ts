/**
 * Who sees **Folders & permissions** (BackOffice spec 4822, ticket 4835) — apart from `./api` so the menu, which imports
 * it eagerly, costs the main bundle only this. One fixed grant: `BackOfficeScreen[ReportJobAdmin, 03]`, the same grant
 * every `Reports/Admin/*` door's route filter requires (a bare 403 without it). Pending or failed denies (fail-closed).
 */
import type { Permissions } from '@/core/permissions'

export const canAdministerReportFolders = (p: Permissions): boolean => p.has('ReportJobAdmin:03')

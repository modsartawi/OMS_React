/**
 * Who sees **Running reports** (BackOffice spec 4822, ticket 4834) — apart from `./api` so the menu, which imports it
 * eagerly, costs the main bundle only this. One fixed grant: `BackOfficeScreen[ReportJobAdmin, 03]`, the grant every
 * `Reports/Admin/*` door's route filter requires (a bare 403 without it). Pending or failed denies (fail-closed).
 */
import type { Permissions } from '@/core/permissions'

export const canSeeRunningReports = (p: Permissions): boolean => p.has('ReportJobAdmin:03')

/**
 * Who sees **Report runs (audit)** (BackOffice spec 4822, ticket 4833) — apart from `./api` so the menu, which imports it
 * eagerly, costs the main bundle only this. One fixed grant: `BackOfficeScreen[ReportJobAudit, 03]` (seeded onto
 * INTERNAL_AUDIT), the same grant every `Reports/Audit/*` door's route filter requires (a bare 403 without it). Pending or
 * failed denies (fail-closed). Auditing is not running: no report's run grant is asked.
 */
import type { Permissions } from '@/core/permissions'

export const canAuditReportRuns = (p: Permissions): boolean => p.has('ReportJobAudit:03')

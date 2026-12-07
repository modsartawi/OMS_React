/**
 * Who sees the Reporting console (BackOffice spec 4822, ticket 4830) — apart from `./api` so the menu, which imports it
 * eagerly, costs the main bundle only this.
 *
 * The console is not one grant: each report carries its OWN run grant (`BackOfficeScreen[runController, 03]`), and ~100
 * reports will come. So rather than one `SCREEN_KEYS` entry per report, the leaf is gated in two steps:
 *
 * 1. `canOpenReportingConsole` — the session's permissions answer is in and holds at least one screen grant at all
 *    (a session holding none cannot hold a run grant). Pending or failed denies (fail-closed).
 * 2. `REPORTING_CONSOLE_OFFER` — the catalogue door, which checks every report's run grant server-side, lists at least
 *    one report this session may run, and the rail is on.
 *
 * The page's in-page backstop reads the same predicate, and then says so when the catalogue holds nothing.
 */
import { api } from '@/core/api'
import type { Permissions } from '@/core/permissions'

export const canOpenReportingConsole = (p: Permissions): boolean => p.settled && !p.failed && p.screens.length > 0

export const REPORTING_CONSOLE_OFFER = {
  queryKey: ['reporting', 'console-offered'] as const,
  queryFn: async (): Promise<boolean> => {
    const catalogue = await api.get<{ enabled?: boolean; reports?: unknown[] }>('Reports/Catalogue')
    return catalogue?.enabled === true && Array.isArray(catalogue.reports) && catalogue.reports.length > 0
  },
}

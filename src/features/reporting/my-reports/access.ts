/**
 * Who sees **My reports & exports** (BackOffice spec 4822, ticket 4831) — apart from `./api` so the menu, which imports
 * it eagerly, costs the main bundle only this.
 *
 * The page is owner-scoped (every row is the caller's own, every door checks it), so it needs no grant of its own; the
 * leaf shows for a session that may run a report OR export a month:
 *
 * 1. `canOpenMyReports` — the permissions answer is in and holds a screen grant at all (fail-closed while pending).
 * 2. `MY_REPORTS_OFFER` — the rail is on and the session may run at least one report (`Reports/Capabilities`) or export
 *    at least one screen (`InquiryExport/Capabilities`). Either door failing counts as "nothing there".
 */
import { api } from '@/core/api'
import type { Permissions } from '@/core/permissions'

export const canOpenMyReports = (p: Permissions): boolean => p.settled && !p.failed && p.screens.length > 0

interface Caps {
  enabled?: boolean
  reports?: unknown[]
  screens?: unknown[]
}

const offers = (caps: Caps | null, list: 'reports' | 'screens') =>
  caps?.enabled === true && Array.isArray(caps[list]) && caps[list].length > 0

export const MY_REPORTS_OFFER = {
  queryKey: ['reporting', 'my-runs-offered'] as const,
  queryFn: async (): Promise<boolean> => {
    const [reports, exports] = await Promise.all([
      api.get<Caps>('Reports/Capabilities').catch(() => null),
      api.get<Caps>('InquiryExport/Capabilities').catch(() => null),
    ])
    return offers(reports, 'reports') || offers(exports, 'screens')
  },
}

import { FolderTree, LibraryBig } from 'lucide-react'
import { canAdministerReportFolders } from '@/features/reporting/report-folders/access'
import { canOpenReportingConsole, REPORTING_CONSOLE_OFFER } from '@/features/reporting/reporting-console/access'
import type { ShellMenuItem } from './menu-model'

/**
 * The **Reporting** nav group (BackOffice spec 4822, ticket 4830): `/reporting/*` is a new URL prefix and a new nav group,
 * so a new area folder (`features/reporting/`). It sits beside the older **Reports** group (invoices, IDoc inspector, SAP
 * export console), which keeps its own screens and name: Reports is a handful of standalone screens, Reporting is the
 * report rail — one console holding every ported report, later My reports & exports (4831), Report runs (4833),
 * Folders & permissions (4835) and Running reports (4834), each added HERE.
 *
 * 🚩 FAILS CLOSED, and hidden until a grant needs it: each report carries its own run grant, so the console leaf asks the
 * catalogue door (`offered`) — which checks every report's grant server-side — only once the permissions answer is in
 * and holds a grant at all; a pending, errored or empty answer, or a catalogue listing nothing, hides the group.
 */
export const REPORTING_MENU: ShellMenuItem = {
  labelKey: 'reporting-console:menu.reporting',
  icon: LibraryBig,
  items: [
    {
      labelKey: 'reporting-console:menu.console',
      icon: LibraryBig,
      routerLink: '/reporting/console',
      activePrefix: '/reporting/console',
      requires: canOpenReportingConsole,
      offered: REPORTING_CONSOLE_OFFER,
    },
    // Folders & permissions (ticket 4835): the admin's filing, behind ReportJobAdmin:03 alone — an admin who may run no
    // report still sees the group with this leaf. Kept LAST, so the leaves the other tickets add go above it.
    {
      labelKey: 'report-folders:menu.folders',
      icon: FolderTree,
      routerLink: '/reporting/folders',
      activePrefix: '/reporting/folders',
      requires: canAdministerReportFolders,
    },
  ],
}

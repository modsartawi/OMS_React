/**
 * Who may open the Retail Command Center (oms 946, BackOffice spec 4165): the analytics view grant (`Analytics:03`, no
 * new grant), while the server offers it — `CommandCenter:Home`, read off the one permissions answer as
 * `extras.commandCenterOn` the way the broadcast composer reads `notificationCenterOn` (decisions §2). A missing flag is
 * off, so nothing shows until the server switch is on. The menu leaf and the page gate read this one predicate.
 *
 * Not the security boundary: the routes refuse without the grant and are absent with the switch off (BO 4166, 4176).
 */
import { canViewAnalytics } from '@/core/analytics-access'
import type { Permissions } from '@/core/permissions'

/** The leaf's and the page gate's one predicate. */
export const canOpenCommandCenter = (p: Permissions): boolean => canViewAnalytics(p) && p.extras.commandCenterOn

/** The grant is held but the server does not offer the command center: the page is absent (the app's not-found, `./PageFrame`). */
export const commandCenterNotOffered = (p: Permissions): boolean => canViewAnalytics(p) && !p.extras.commandCenterOn

/**
 * "My categories" links a category's open cluster alerts to their list (oms 1046; the list is spec 4756's page, behind
 * `ClusterAlerts:03`): a count links there only for a reader who holds that grant, and is plain text otherwise. The price
 * alerts' link reads the server's `canOpenPriceRoom` instead (decision P7).
 */
export const canOpenClusterAlertList = (p: Permissions): boolean => p.has('ClusterAlerts:03')

/**
 * The supply room's links into demand planning's own pages (oms 1045, BackOffice spec 4765): each page is behind
 * `DemandPlanning:03`, so a figure links there only for a reader who holds it, and is plain text otherwise. Read here, not
 * imported from `features/demand-planning` (no cross-feature imports, `.claude/rules/feature-structure.md`).
 */
export const canOpenDemandPlanningPages = (p: Permissions): boolean => p.has('DemandPlanning:03')

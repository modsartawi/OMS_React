/**
 * Who may open the Shoppers page (oms 1059, BackOffice spec 4952): the analytics view grant (`Analytics:03`, no new
 * grant; the server's routes are `ViewGated`), and only once the page is rolled out. Until then the build's
 * `VITE_SHOPPERS` is not `on`: the menu leaf does not show and the page sends the reader home. A staging build may set
 * it to look at the page first. The menu leaf and the page gate read this one predicate.
 *
 * Not the security boundary: the routes refuse without the grant, and are absent (a bare 404) while the server's
 * `Analytics:Shoppers` is off.
 */
import { canViewAnalytics } from '@/core/analytics-access'
import type { Permissions } from '@/core/permissions'

/** The build has the page rolled out. Read at call time, so a test can stub the environment. */
export const shoppersLive = (): boolean => import.meta.env.VITE_SHOPPERS === 'on'

/** The leaf's and the page gate's one predicate. */
export const canOpenShoppers = (p: Permissions): boolean => shoppersLive() && canViewAnalytics(p)

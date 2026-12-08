import { BadgeCheck, BadgePercent, BellRing, CalendarClock, ChartColumn, ChartColumnBig, CircleHelp, FileText, Gauge, Home, LayoutDashboard, Layers, Library, ListChecks, Scale, Tags, Trash2, TrendingUp, Users, Warehouse, type LucideIcon } from 'lucide-react'
import { MY_SCHEDULES_PATH } from '@/core/analytics-routes'
import { PROMOTION_PERFORMANCE_PATH } from '@/core/promotion-performance-routes'
import { canOpenPromotionPerformance } from '@/features/analytics/promotion-performance/access'
import { CLUSTER_ALERTS_PATH, COMMAND_CENTER_PATH, MY_CATEGORIES_PATH, SUPPLY_PATH } from '@/core/command-center-routes'
import { canViewAnalytics } from '@/core/analytics-access'
import { canReadHelp } from '@/core/help/help-access'
import { MY_SCHEDULES_OFFERED_KEY, mySchedulesOffered } from '@/features/analytics/boards/access'
import { canOpenCommandCenter } from '@/features/analytics/command-center/access'
import { canOpenClusterAlerts } from '@/features/analytics/command-center/cluster-alerts-access'
import { LIBRARY_PAGES, type LibraryMenuPage } from '@/features/analytics/boards/library-pages'
import { canViewPriceWatch } from '@/features/analytics/price-command-center/access'
import { DECISIONS_PATH } from '@/core/decisions-routes'
import { SHOPPERS_PATH } from '@/core/shoppers-routes'
import { canOpenShoppers } from '@/features/analytics/shoppers/access'
import { canOpenDecisions } from '@/features/analytics/decisions/access'
import type { MenuOffer, ShellMenuItem } from './menu-model'

/**
 * The Analytics nav group (spec 766 §F, ticket 767): `/analytics/*` is a new URL prefix and a new nav group,
 * so a new area folder (`features/analytics/`). `menu-model.ts` places it once; a later slice adds its leaf
 * HERE. Every library label lives in `boards` (the area's first namespace, `menu.*`); a feature with its own grant
 * keeps its label in its own namespace (the price command center, 934).
 *
 * 🚩 FAILS CLOSED: every library leaf reads `canViewAnalytics` (`Analytics:03`), the price command center
 * `canViewPriceWatch` (`PriceWatch:03`), off the one permissions answer (oms 914) — the SAME predicate as each page's own
 * `ScreenGate` — so a pending, errored or malformed answer hides the group.
 */

/**
 * 886 (BackOffice spec 3631 S30): "My schedules" is offered to any reader with the view grant — but only while the
 * personal-schedules doors answer: `ANALYTICS-424` (the switch off) hides it, and so does any other failure.
 */
const mySchedulesOffer: MenuOffer = {
  queryKey: MY_SCHEDULES_OFFERED_KEY,
  queryFn: () => mySchedulesOffered(),
}

/**
 * oms 951 (BackOffice spec 4182 §D): the help leaf shows "wherever the Analytics menu shows" — to a library reader and
 * to a PriceWatch-only reader alike (`canReadHelp`, the same predicate as the copilot's "How do I…?" row). The route
 * itself needs a login only. 🚩 Orchestrator default, open to the owner's veto.
 */
const canReadAnalyticsHelp = canReadHelp

const PAGE_ICON: Record<LibraryMenuPage, LucideIcon> = {
  home: Home,
  boards: LayoutDashboard,
  views: ChartColumn,
  reports: FileText,
  shared: Users,
  certified: BadgeCheck,
  catalog: Library,
  deleted: Trash2,
  help: CircleHelp,
}

/**
 * BackOffice spec 4504 (ticket 4509; 4447 decision 9): the Promotions sub-group — "Promotion performance", and greyed
 * places for Spec B's readings (promotion types compared, a period judged, discount with no promotion number), which get
 * their own screens later. Every leaf on the page's one predicate (`canOpenPromotionPerformance`: the view grant, once the
 * page is rolled out, 4519), so the whole sub-group stays hidden until then. Last in the Analytics group.
 */
export const PROMOTIONS_MENU: ShellMenuItem = {
  labelKey: 'promotion-performance:menu.promotions',
  icon: Tags,
  routerLink: PROMOTION_PERFORMANCE_PATH,
  activePrefix: '/analytics/promotions',
  requires: canOpenPromotionPerformance,
  items: [
    {
      labelKey: 'promotion-performance:menu.performance',
      icon: TrendingUp,
      routerLink: PROMOTION_PERFORMANCE_PATH,
      requires: canOpenPromotionPerformance,
    },
    ...(['typesAgainst', 'periodJudged', 'noNumber'] as const).map((place) => ({
      labelKey: `promotion-performance:menu.${place}`,
      greyed: true,
      requires: canOpenPromotionPerformance,
    })),
  ],
}

/**
 * oms 1042 (BackOffice spec 4756): the command center's Range sub-group — "Cluster alerts", the category manager's list,
 * on its own grant (`ClusterAlerts:03`) while the server offers the command center (`canOpenClusterAlerts`, the page
 * gate's own predicate). Right after the command center home.
 */
export const RANGE_MENU: ShellMenuItem = {
  labelKey: 'command-center:menu.range',
  icon: Layers,
  routerLink: CLUSTER_ALERTS_PATH,
  activePrefix: CLUSTER_ALERTS_PATH,
  requires: canOpenClusterAlerts,
  items: [
    {
      labelKey: 'command-center:menu.clusterAlerts',
      icon: BellRing,
      routerLink: CLUSTER_ALERTS_PATH,
      activePrefix: CLUSTER_ALERTS_PATH,
      requires: canOpenClusterAlerts,
    },
  ],
}

/**
 * 839 (BackOffice spec 3437 §G): one leaf per library page, all on the one view grant. Each leaf lights only its own
 * page; Home keeps the whole `/analytics` subtree as its prefix, so an item page (`/analytics/board/:id`, `new`…)
 * lights Home and keeps the group open — the longer leaves win on their own pages (`markedLeaf`).
 */
export const ANALYTICS_MENU: ShellMenuItem = {
  labelKey: 'boards:menu.analytics',
  icon: ChartColumnBig,
  items: [
    ...LIBRARY_PAGES.map(({ page, path, labelKey }) => ({
      labelKey,
      icon: PAGE_ICON[page],
      routerLink: path,
      ...(page === 'home' ? { activePrefix: '/analytics' } : page === 'help' ? { activePrefix: '/analytics/help' } : {}),
      requires: page === 'help' ? canReadAnalyticsHelp : canViewAnalytics,
    })),
    // 886: last, after the library's leaves — it lists schedules, not items. Shown only while `mySchedulesOffer` says yes.
    {
      labelKey: 'boards:menu.mySchedules',
      icon: CalendarClock,
      routerLink: MY_SCHEDULES_PATH,
      requires: canViewAnalytics,
      offered: mySchedulesOffer,
    },
    // 946 (BackOffice spec 4165): the Retail Command Center home, on the view grant AND the server's `CommandCenter:Home`
    // switch (`extras.commandCenterOn` on the one permissions answer) — the page gate's own predicate. Before the price
    // command center, which stays last.
    {
      labelKey: 'command-center:menu.commandCenter',
      icon: Gauge,
      routerLink: COMMAND_CENTER_PATH,
      activePrefix: COMMAND_CENTER_PATH,
      requires: canOpenCommandCenter,
    },
    // 1044 (BackOffice spec 4765): the command center's supply room, on the same predicate (decision O8: no permissions
    // extra; with `CommandCenter:SupplyRoom` off the route is absent and the page says the room is switched off).
    {
      labelKey: 'command-center:menu.supply',
      icon: Warehouse,
      routerLink: SUPPLY_PATH,
      requires: canOpenCommandCenter,
    },
    // 1046 (BackOffice spec 4773): a category manager's page, on the command center's own predicate (no permissions extra;
    // with `CommandCenter:PriceIndex` off its routes are absent and the page says it is switched off).
    {
      labelKey: 'command-center:menu.myCategories',
      icon: ListChecks,
      routerLink: MY_CATEGORIES_PATH,
      requires: canOpenCommandCenter,
    },
    RANGE_MENU,
    // 934 (BackOffice spec 4127): the price command center, on its OWN grant (`PriceWatch:03`), not the library's —
    // a PriceWatch-only user sees the group with this one leaf (`filterMenu` keeps a group with any visible leaf).
    {
      labelKey: 'price-command-center:menu.priceCommandCenter',
      icon: BadgePercent,
      routerLink: '/analytics/price-command-center',
      activePrefix: '/analytics/price-command-center',
      requires: canViewPriceWatch,
    },
    PROMOTIONS_MENU,
    // oms 1059 (BackOffice spec 4952): Shoppers, on the view grant once the build switch (`VITE_SHOPPERS=on`) is set.
    {
      labelKey: 'shoppers:menu.shoppers',
      icon: Users,
      routerLink: SHOPPERS_PATH,
      requires: canOpenShoppers,
    },
    // 1057 (BackOffice spec 4922): the business's decisions, last, on its own grants (any of BusinessDecisions 01, 05, 06).
    {
      labelKey: 'decisions:menu.decisions',
      icon: Scale,
      routerLink: DECISIONS_PATH,
      activePrefix: DECISIONS_PATH,
      requires: canOpenDecisions,
    },
  ],
}

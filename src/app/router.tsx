import { createBrowserRouter, Navigate, Outlet, redirect, useSearchParams, type LoaderFunctionArgs, type RouteObject } from 'react-router'
import { ALL_ITEMS_PATH, LIBRARY_PAGES, libraryRedirect, type LibraryPage, type LibraryPageEntry } from '@/features/analytics/boards/library-pages'
import { CC_ROUTES } from '@/core/command-center-routes'
import { CLUSTER_ALERT_ROUTE } from '@/core/command-center-routes'
import { PP_ROUTE } from '@/core/promotion-performance-routes'
import { SHOPPERS_ROUTE } from '@/core/shoppers-routes'
import { setNavigator } from '@/core/nav'
import ProtectedLayout from '@/features/auth/ProtectedLayout'
import RouteError from '@/app/RouteError'
import type { PaletteRouteHandle } from '@/core/commands/palette-model'
import type { ShellRouteHandle } from '@/layout/shell-route'
import { insuranceRulesRoute } from './insurance-rules-routes'
import { insuranceRoute } from './insurance-routes'
import { returnsRoute } from './returns-routes'
import { demandPlanningRoute } from './demand-planning-routes'
import { specialRequestsRoute } from './special-requests-routes'
import { storeTargetsRoute } from './store-targets-routes'
import { fieldVisitsRoute } from './field-visits-routes'
import { posRoute } from './pos-routes'
import { wasfatyRoute } from './wasfaty-routes'

// The palette's one opt-out (spec 380 K7, 375 R4), as an explicit route flag. The print
// routes are chromeless and have no palette.
const PRINT_ROUTE: PaletteRouteHandle = { print: true }
// A report's print page opened under a render ticket (ADR 0125, ticket 835) is headless Chromium printing a scheduled
// run: it holds no session, and the ticket (read by the page) is its whole credential for that one run, so the session
// guard steps aside. Opened by a person (no ticket), it is guarded like every print page.
function ReportPrintGuard() {
  const [search] = useSearchParams()
  return (search.get('ticket') ?? '').trim() ? <Outlet /> : <ProtectedLayout chromeless />
}
// The single-key screens — the list and Delivery details (ticket 393; ruling 365 §2).
/**
 * The Stock area's old addresses (they lived under OMS, Materials and Hybris stock before the Stock group): each
 * redirects to its new path with its query string, so a bookmark, an email link or a server-sent tile link (Stock
 * health's `link`) still lands on the page with its filters.
 */
const STOCK_MOVES: readonly (readonly [string, string])[] = [
  ['oms/stock-health', '/stock/health'],
  ['oms/store-stages', '/stock/store-stages'],
  ['oms/held-stock-report/refusals', '/stock/refusals'],
  ['oms/held-stock-report/held', '/stock/held'],
  ['oms/held-stock-report/gates', '/stock/gates'],
  ['oms/hold-daily-list', '/stock/stale-holds'],
  ['materials/stock', '/stock/check'],
  ['hybris-stock/stores', '/stock/hybris/stores'],
  ['hybris-stock/materials', '/stock/hybris/materials'],
  ['hybris-stock/pushes', '/stock/hybris/pushes'],
  // BackOffice spec 4822 (ticket 4831): My exports became My reports & exports, one page in the Reporting group.
  ['collection/exports', '/reporting/runs'],
  ['oms/exports', '/reporting/runs'],
  ['insurance/exports', '/reporting/runs'],
]
const movedTo =
  (to: string) =>
  ({ request }: LoaderFunctionArgs) =>
    redirect(`${to}${new URL(request.url).search}`)

/** 839/840: an analytics library route's loader — an old `/analytics?who=…&kind=…` link lands on its leaf. */
const libraryLoader =
  (page: LibraryPage) =>
  ({ request }: LoaderFunctionArgs) => {
    const to = libraryRedirect(page, new URL(request.url).searchParams)
    return to ? redirect(to) : null
  }

/** A menu leaf drawn by the library page (every leaf but Home, the Catalog and the help, which have their own pages). */
const isLibraryLeaf = (p: LibraryPageEntry): p is LibraryPageEntry & { page: Exclude<LibraryPageEntry['page'], 'home' | 'catalog' | 'help'> } =>
  p.page !== 'home' && p.page !== 'catalog' && p.page !== 'help'

const SINGLE_KEYS: PaletteRouteHandle = { singleKeys: true }
// The call center console fills the shell's content area (ticket 407).
const FILL_CONTENT: ShellRouteHandle = { fill: true }
// A board's TV mode (ticket 780): `?tv=1` hides the shell for a wall screen.
const TV_MODE: ShellRouteHandle = { chromeless: 'tv' }

/** Each screen under the shell fails into RouteError in the shell's outlet, so the menu stays (2026-12-03). */
function withErrorScreen(routes: RouteObject[]): RouteObject[] {
  return routes.map((route) => (route.errorElement ? route : { ...route, errorElement: <RouteError /> }))
}

// Library/data mode (baseline §1): plain route arrays; each future module
// contributes its own subtree here. Lazy chunks: login + each screen.
export const router = createBrowserRouter([
  {
    path: '/login',
    lazy: async () => ({ Component: (await import('@/features/auth/LoginPage')).default }),
  },
  // PROTOTYPE — throwaway (wayfinder ticket 135). Top-level, OUTSIDE
  // ProtectedLayout on purpose: the call-center console renders its own
  // full-viewport layout with no app chrome (map 126 note 13), and hosting it
  // inside AppShell would hide exactly the thing being judged.
  {
    path: '/prototype/callcenter-console',
    lazy: async () => ({
      Component: (await import('@/features/callcenter/__prototype__/ConsolePrototypePage')).default,
    }),
  },
  // PROTOTYPE — throwaway (wayfinder ticket 138). Same reasoning: it mounts
  // 135's console whole, with only the guidance region swapped per variant.
  {
    path: '/prototype/near-miss-guidance',
    lazy: async () => ({
      Component: (await import('@/features/callcenter/__prototype__/guidance/GuidancePrototypePage')).default,
    }),
  },
  // PROTOTYPE — throwaway (wayfinder ticket 175, reaching 176 + 155). Same
  // reasoning again: 135's furniture whole, with the HEADER-CAPTURE region
  // swapped per variant — the opening gate, fulfilment mode, the store pick,
  // the slot, source + reference, and the payment type that is drawn nowhere.
  {
    path: '/prototype/callcenter-header',
    lazy: async () => ({
      Component: (await import('@/features/callcenter/__prototype__/header/HeaderPrototypePage')).default,
    }),
  },
  // PROTOTYPE — throwaway (wayfinder ticket 176, drawing 155 + 156). Unlike the
  // three above it mounts the REAL ConsoleShell rather than a host that looks
  // like it: the subject is what the SHIPPED console does when `deliveryType`
  // flips, which a hand-drawn host would answer by construction (177's lesson).
  {
    path: '/prototype/callcenter-fulfilment',
    lazy: async () => ({
      Component: (await import('@/features/callcenter/console/__prototype__/FulfilmentPrototypePage')).default,
    }),
  },
  // PROTOTYPE — throwaway (wayfinder ticket 159: the coupon and the loyalty
  // signup, the two settled features 135 and 138 never drew). Mounts the REAL
  // ConsoleShell for 176's reason. ⚠ Every v1.10 field it renders is a stub —
  // no server carries `header.coupons` yet.
  {
    path: '/prototype/callcenter-coupon',
    lazy: async () => ({
      Component: (await import('@/features/callcenter/console/__prototype__/CouponSignupPrototypePage')).default,
    }),
  },
  // The two collection documents' print routes (spec 249, tickets 251 and 252).
  // Top-level and OUTSIDE the AppShell subtree below on purpose: a print page's
  // entire body IS the document (241), so there is no nav, no shell and nothing
  // hidden behind `@media print` to keep off the paper. `chromeless` keeps the
  // session guard — the chrome is what differs, never the auth.
  // A report's print page (spec 819, ticket 827): outside the shell, so the paper is the report alone; its values ride in the query string.
  {
    path: '/analytics/print/report/:id',
    element: <ReportPrintGuard />,
    handle: PRINT_ROUTE,
    children: [{ index: true, lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsReportPrintPage')).default }) }],
  },
  // The catalog's print page (BackOffice spec 3437 §G, ticket 845): the path is fixed by the server's renderer
  // (`AnalyticsCatalogPrint`, `?lang=…&ticket=…`); guarded like the report's — a ticket steps the session guard aside.
  {
    path: '/analytics/print/catalog',
    element: <ReportPrintGuard />,
    handle: PRINT_ROUTE,
    children: [{ index: true, lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsCatalogPrintPage')).default }) }],
  },
  // The whole analytics help on paper (oms 953, BackOffice spec 4182 §D), `?lang=en|ar`: outside the shell like its
  // siblings; a login only (the help holds no business data). The feature takes the area.
  {
    path: '/analytics/print/help',
    element: <ProtectedLayout chromeless />,
    handle: PRINT_ROUTE,
    children: [
      {
        index: true,
        lazy: async () => {
          const { default: HelpPrintPage } = await import('@/features/help/HelpPrintPage')
          return { Component: () => <HelpPrintPage area="analytics" /> }
        },
      },
    ],
  },
  // A pharmacy's Mini POS QR (oms 927, BackOffice 4043): outside the shell so the paper is the code alone; `chromeless`
  // keeps the session guard. The page reads `MiniPosAdmin:06` itself.
  {
    path: '/mini-pos/print/:storeCode',
    element: <ProtectedLayout chromeless />,
    handle: PRINT_ROUTE,
    children: [{ index: true, lazy: async () => ({ Component: (await import('@/features/mini-pos/stores/MiniPosQrPrintPage')).default }) }],
  },
  {
    path: '/collection/receipt/:collectionReceiptId',
    element: <ProtectedLayout chromeless />,
    handle: PRINT_ROUTE,
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/ReceiptPrintPage')).default,
        }),
      },
    ],
  },
  {
    path: '/collection/acr/:acrId',
    element: <ProtectedLayout chromeless />,
    handle: PRINT_ROUTE,
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/AcrPrintPage')).default,
        }),
      },
    ],
  },
  {
    path: '/',
    Component: ProtectedLayout,
    // A failing screen shows RouteError INSIDE the shell (the menu stays); outside it, the root's one below.
    errorElement: <RouteError />,
    children: withErrorScreen([
      { index: true, lazy: async () => ({ Component: (await import('@/app/HomePage')).default }) },
      // The copilot as a full page (ticket 735, spec 734 D11) — the same panel the top bar's "Ask the OMS"
      // opens, behind `canAskCopilot` on the one permissions answer, failing closed. Not a nav item.
      {
        path: 'copilot',
        lazy: async () => ({ Component: (await import('@/features/copilot/CopilotPage')).default }),
      },
      // The copilot's house rules (ticket 790, BackOffice 3395) — curators only, behind `canCurateCopilot` (`Copilot:01` and
      // `Copilot:06`), failing closed. Its nav item is under Administration.
      {
        path: 'copilot/rules',
        lazy: async () => ({ Component: (await import('@/features/copilot/CopilotRulesPage')).default }),
      },
      // "What the copilot knows about me" (ticket 894, BackOffice 3633 R28 / 3689) — reached from the copilot panel, behind
      // `canAskCopilot`; its entry is hidden while `GET Copilot/Me` answers COPILOT-430 (own readings off). Not a nav item.
      {
        path: 'copilot/me',
        lazy: async () => ({ Component: (await import('@/features/copilot/CopilotMePage')).default }),
      },
      // Analytics (spec 766 §F, ticket 767) — the `analytics` area, behind `Analytics:03` (`canViewAnalytics`), failing
      // closed. The home lists the items (770); `board/:id` is 770's not-found placeholder until 771 draws boards;
      // `board/:id/edit` (777) and `new` (775) join this block. The copilot links to `/analytics/view/:id` by route
      // string only.
      // 839 (BackOffice spec 3437 §G): one route per library leaf, each the library with its route fixing who / kind /
      // folder (`library-pages`); Home is still the whole library until 840; the Catalog is 841's placeholder. The
      // loader redirects an old `/analytics?who=…&kind=…` (and `folder=deleted`) to its leaf, on every navigation, so
      // a chip on Home that picks a leaf's slice lands on that leaf too.
      // 840: Home is its own page (recent / pinned / newest certified); its loader sends an old library link on to
      // its leaf or to All my items (`analytics/library`, the whole library, not a menu leaf).
      {
        path: 'analytics',
        loader: libraryLoader('home'),
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsHomePage')).default }),
      },
      ...[...LIBRARY_PAGES.filter(isLibraryLeaf), { page: 'library' as const, path: ALL_ITEMS_PATH }].map(({ page, path }) => ({
        path: path.slice(1),
        loader: libraryLoader(page),
        lazy: async () => {
          const { default: Library } = await import('@/features/analytics/boards/AnalyticsLibraryPage')
          return { Component: () => <Library page={page} /> }
        },
      })),
      {
        path: 'analytics/catalog',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsCatalogPage')).default }),
      },
      {
        path: 'analytics/board/:id',
        handle: TV_MODE,
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsBoardPage')).default }),
      },
      {
        // The board editor (777) shares the builder's page: `?kind=board` makes a new board, this edits one.
        path: 'analytics/board/:id/edit',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsEditorPage')).default }),
      },
      {
        // A report, the runner's page (spec 819, ticket 827).
        path: 'analytics/report/:id',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsReportPage')).default }),
      },
      {
        // A report's designer (spec 819, ticket 828); a new report is `new?kind=report`.
        path: 'analytics/report/:id/edit',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/ReportDesignerPage')).default }),
      },
      {
        // A report's kept runs (spec 819, ticket 833): the owner's, curators' and each run's own recipients'.
        path: 'analytics/report/:id/runs',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsReportRunsPage')).default }),
      },
      {
        // The reader's personal schedules (886, BackOffice spec 3631 S30): any reader with the view grant.
        path: 'analytics/my-schedules',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/MySchedulesPage')).default }),
      },
      {
        // The SQL editor (890, BackOffice spec 3632 Q45): a SQL item's, and a statement not yet saved (the copilot's Edit,
        // the statement in route state).
        path: 'analytics/sql/new',
        lazy: async () => {
          const { default: Page } = await import('@/features/analytics/boards/AnalyticsSqlEditorPage')
          return { Component: () => <Page isNew /> }
        },
      },
      {
        path: 'analytics/sql/:id',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsSqlEditorPage')).default }),
      },
      // Item lists (oms 925, BackOffice spec 4057): the upload of a new list and a list's re-upload (author grant), and a
      // list's own page (its audience). The library's kind and New entry are 926's.
      {
        path: 'analytics/itemlist/new',
        lazy: async () => ({ Component: (await import('@/features/analytics/item-lists/ItemListUploadPage')).default }),
      },
      {
        path: 'analytics/itemlist/:id/upload',
        lazy: async () => ({ Component: (await import('@/features/analytics/item-lists/ItemListUploadPage')).default }),
      },
      {
        path: 'analytics/itemlist/:id',
        lazy: async () => ({ Component: (await import('@/features/analytics/item-lists/ItemListPage')).default }),
      },
      {
        path: 'analytics/view/:id',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsViewPage')).default }),
      },
      {
        // The builder (775): `?kind=view` builds an analytics view; `?kind=board` is the board editor's (777);
        // `?kind=report` the report designer's (828).
        path: 'analytics/new',
        lazy: async () => ({ Component: (await import('@/features/analytics/boards/AnalyticsEditorPage')).default }),
      },
      {
        // oms 1043 (BackOffice spec 4756): one cluster alert — its reason, its effect on supply and the decision. Gated in
        // the page (`ClusterAlerts:03`, the command center's frame); the server maps its routes only with the alerts on.
        path: CLUSTER_ALERT_ROUTE,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/ClusterAlertPage')).default }),
      },
      {
        // 946 (BackOffice spec 4165): the Retail Command Center home. Gated in the page (grant + `CommandCenter:Home`).
        path: CC_ROUTES.home,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/CommandCenterPage')).default }),
      },
      {
        // 949: a category profile at either depth (`CATEGORY_PROFILE_PATTERN`, `@/core/command-center-routes`), narrowed in its query string.
        path: CC_ROUTES.categoryProfile,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/CategoryProfilePage')).default }),
      },
      {
        // 1046 (BackOffice spec 4773): a category manager's page. Gated in the page; its route's 404 means
        // `CommandCenter:PriceIndex` is off.
        path: CC_ROUTES.myCategories,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/MyCategoriesPage')).default }),
      },
      {
        // 948: a pharmacy's store profile (`STORE_PROFILE_PATTERN`, `@/core/command-center-routes`), its period in the query string.
        path: CC_ROUTES.storeProfile,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/StoreProfilePage')).default }),
      },
      {
        // 1044 (BackOffice spec 4765): the supply room. Gated in the page; its route's 404 means `CommandCenter:SupplyRoom` is off.
        path: CC_ROUTES.supply,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/SupplyPage')).default }),
      },
      {
        // 1042 (BackOffice spec 4756): cluster alerts, the category manager's list. Gated in the page (`ClusterAlerts:03`).
        path: CC_ROUTES.clusterAlerts,
        lazy: async () => ({ Component: (await import('@/features/analytics/command-center/ClusterAlertsPage')).default }),
      },
      {
        // BackOffice spec 4504 (ticket 4509): Promotion performance, one promotion read in full. Gated in the page (the
        // view grant), and the app's not-found until the rollout switch (`promotion-performance/access`, 4519).
        path: PP_ROUTE,
        lazy: async () => ({ Component: (await import('@/features/analytics/promotion-performance/PromotionPerformancePage')).default }),
      },
      {
        // oms 1059 (BackOffice spec 4952): Shoppers, the chain's shopper reading. Gated in the page (the view grant), and
        // sends the reader home until the build switch (`shoppers/access`, `VITE_SHOPPERS=on`); the server's routes are
        // absent while `Analytics:Shoppers` is off.
        path: SHOPPERS_ROUTE,
        lazy: async () => ({ Component: (await import('@/features/analytics/shoppers/ShoppersPage')).default }),
      },
      // The price command center (oms 934, BackOffice spec 4127): price alerts, and the tabs 935–939 add. Gated in-page
      // by `canViewPriceWatch` (`PriceWatch:03`); the server's grant filter is the boundary.
      {
        path: 'analytics/price-command-center',
        lazy: async () => ({ Component: (await import('@/features/analytics/price-command-center/PriceCommandCenterPage')).default }),
      },
      // Decisions (oms 1057, BackOffice spec 4922): mine, the team's, the month's counts and how the system is used. Gated
      // in-page (any of BusinessDecisions 01, 05, 06; each tab its own); the routes are absent while the server switch is off.
      {
        path: 'analytics/decisions',
        lazy: async () => ({ Component: (await import('@/features/analytics/decisions/DecisionsPage')).default }),
      },
      // The analytics help center (oms 951, BackOffice spec 4182 §D): a login only, no grant — the help holds no
      // business data. `/analytics/help` opens `start`. The feature takes the area, so a later area reuses it.
      // ONE route for the start and every article (review 4182 #3): two sibling routes would remount the page on
      // opening a search result and clear its search box.
      {
        path: 'analytics/help/:slug?',
        lazy: async () => {
          const { default: HelpPage } = await import('@/features/help/HelpPage')
          return { Component: () => <HelpPage area="analytics" /> }
        },
      },
      {
        path: 'oms/deliveries',
        handle: SINGLE_KEYS,
        lazy: async () => ({ Component: (await import('@/features/oms/deliveries/DeliveriesPage')).default }),
      },
      // The Order / ERX list (ticket 786, BackOffice spec 3389): orders and ERX by any identifier,
      // before they have a delivery. Read-only; J/K/I and `/` as on the delivery list.
      {
        path: 'oms/orders',
        handle: SINGLE_KEYS,
        lazy: async () => ({ Component: (await import('@/features/oms/orders/OrdersPage')).default }),
      },
      // Screen 2 — two routes, one component. `openedAs` is fixed by the ROUTE
      // and picks the load/refresh endpoint; it is NOT interchangeable with the
      // payload's `documentCategory`, which picks the mutation endpoint (D-17 /
      // D-19). A delivery-return loads via Delivery/{no} but mutates via
      // UpdateDocument, so deriving either from the other 404s or mis-posts.
      {
        path: 'oms/document/:documentNo',
        lazy: async () => {
          const { default: Page } = await import('@/features/oms/document/DocumentDetailsPage')
          return { Component: () => <Page openedAs="document" /> }
        },
      },
      {
        path: 'oms/delivery/:deliveryNo',
        handle: SINGLE_KEYS,
        lazy: async () => {
          const { default: Page } = await import('@/features/oms/document/DocumentDetailsPage')
          return { Component: () => <Page openedAs="delivery" /> }
        },
      },
      // Central invoicing's bulk screen (ticket 332) — in the OMS area, behind its OWN grant.
      {
        path: 'oms/central-invoice',
        lazy: async () => ({
          Component: (await import('@/features/oms/central-invoice/CentralInvoicePage')).default,
        }),
      },
      // …and the list of what was raised (ticket 333), the same feature and the same grant.
      // `central-invoices`, not `central-invoice/list`: the raise leaf's prefix would claim it.
      {
        path: 'oms/central-invoices',
        lazy: async () => ({
          Component: (await import('@/features/oms/central-invoice/CentralInvoicesPage')).default,
        }),
      },
      // Delivery statistics (ticket 484, BackOffice brief 2641) — the till's Statistics across every
      // store, behind the OMS list grant on the shared OMS probe. Read-only.
      {
        path: 'oms/delivery-statistics',
        lazy: async () => ({
          Component: (await import('@/features/oms/delivery-statistics/DeliveryStatisticsPage')).default,
        }),
      },
      // Dispatch scorecard (ticket 543, BackOffice spec 2952) — HQ ranks stores and staff on competed
      // deliveries and drills to the bids, behind its own grant on the one permissions answer. Filters in the URL.
      {
        path: 'oms/dispatch-scorecard',
        lazy: async () => ({
          Component: (await import('@/features/oms/dispatch-scorecard/DispatchScorecardPage')).default,
        }),
      },
      // Closes after a take (ticket 758, spec 3326) — every close after a take, estate-wide, with who caused it
      // and the reason as given; the scorecard's own feature, probe and Drill door. Filters in the URL.
      {
        path: 'oms/dispatch-scorecard/closes',
        lazy: async () => ({
          Component: (await import('@/features/oms/dispatch-scorecard/ClosesPage')).default,
        }),
      },
      // The retired sourcing advisor (ticket 738's pages, removed by ticket 974 with BackOffice 4397): its entry's old
      // address opens the comparison results page, and its order link (Delivery details' "Why this store?") opens that
      // order's stored run in the simulator, or says it has none and offers a replay.
      // (Its old filters are dropped: they are not the results page's.)
      { path: 'oms/sourcing-advisor', loader: () => redirect('/oms/sourcing-results') },
      {
        path: 'oms/sourcing-advisor/order/:orderNo',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-order-link/OldOrderLinkPage')).default,
        }),
      },
      // Sourcing simulator (ticket 962, BackOffice spec 4354 §19) — the workbench: build a cart, run it, read the plans.
      // Behind the advisor's run grant (provisional key). Its path is `SIMULATOR_PATH` in `@/core/sourcing-advisor`.
      {
        path: 'oms/sourcing-simulator',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-simulator/SourcingSimulatorPage')).default,
        }),
      },
      // Kept runs (ticket 969, BackOffice spec 4354 §12) — the caller's kept runs; a run's link opens the simulator on
      // it. The simulator's own page, under the run grant. Its path is `KEPT_RUNS_PATH` in `@/core/sourcing-advisor`.
      {
        path: 'oms/sourcing-simulator/kept',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-simulator/KeptRunsPage')).default,
        }),
      },
      // The store record list (ticket 969, BackOffice spec 4354 §6, §14, §19) — read only, under the run grant.
      {
        path: 'oms/sourcing-record',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-record/SourcingRecordPage')).default,
        }),
      },
      // The comparison results page (ticket 971, BackOffice spec 4354 §17) — under the advisor view grant. The menu's
      // "Sourcing advisor" entry opens it (ticket 974).
      {
        path: 'oms/sourcing-results',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-results/SourcingResultsPage')).default,
        }),
      },
      // Weight sets (ticket 967, BackOffice spec 4354 §10, §19) — the sets and versions, the candidate log and the
      // marking screen. Open to whoever runs, saves or marks sets (provisional keys).
      {
        path: 'oms/sourcing-sets',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-sets/SourcingSetsPage')).default,
        }),
      },
      // Sourcing planner data (ticket 968, BackOffice spec 4354 §19) — the eight planner tables, each tab under one of the
      // three planner grants (provisional keys); the page opens with any one of them.
      {
        path: 'oms/sourcing-planner',
        lazy: async () => ({
          Component: (await import('@/features/oms/sourcing-planner/SourcingPlannerPage')).default,
        }),
      },
      // Serial refusals (ticket 573, BackOffice spec 3049 / 3065) — every SOLD / HELD answer head office gave a till's
      // serial check, by staff, serial, store and article, behind its own grant on the one permissions answer. Filters in the URL.
      {
        path: 'oms/serial-refusals',
        lazy: async () => ({
          Component: (await import('@/features/oms/serial-refusals/SerialRefusalsPage')).default,
        }),
      },
      // Bupa line outcomes (oms 899, BackOffice spec 3888 / doors 3889–3891) — every Bupa Care Connect line whose
      // dispensed item or quantity differs from what Bupa sent, behind its own grant on the one permissions answer.
      // `?from=&to=&store=&kind=` live in the URL.
      {
        path: 'oms/bupa-line-outcomes',
        lazy: async () => ({
          Component: (await import('@/features/oms/bupa-line-outcomes/BupaLineOutcomesPage')).default,
        }),
      },
      // Expired approval picks (BackOffice spec 3849 / ticket 3874) — the insurance team's weekly report of approval picks
      // that expired with no sale, per store and pharmacist, behind its own grant on the one permissions answer. Filters in the URL.
      {
        path: 'oms/expired-approval-picks',
        lazy: async () => ({
          Component: (await import('@/features/oms/expired-approval-picks/ExpiredApprovalPicksPage')).default,
        }),
      },
      // HQ's two held-stock reports (BackOffice spec 3849 / ticket 3873), read before a switch is moved — the take refusals
      // and what held would take off the channels' figure — behind its grant on the one permissions answer. Filters in the URL.
      {
        path: 'stock/refusals',
        lazy: async () => ({
          Component: (await import('@/features/stock/held-stock-report/RefusalsPage')).default,
        }),
      },
      {
        path: 'stock/held',
        lazy: async () => ({
          Component: (await import('@/features/stock/held-stock-report/HeldPage')).default,
        }),
      },
      // The till-side gate figures per store (BackOffice ticket 3900), behind the same probe.
      {
        path: 'stock/gates',
        lazy: async () => ({
          Component: (await import('@/features/stock/held-stock-report/GatesPage')).default,
        }),
      },
      // HQ's daily list of holds that should have ended (BackOffice spec 3849 / ticket 3872), behind its own
      // grant on the one permissions answer. Kind, cause, stores, tab and the drilled store live in the URL.
      {
        path: 'stock/stale-holds',
        lazy: async () => ({
          Component: (await import('@/features/stock/hold-daily-list/HoldDailyListPage')).default,
        }),
      },
      // Store stages (BackOffice spec 3849 / ticket 3899) — each store's stage at Stock Visibility and its log; a named
      // permission moves it. Behind its own grant on the one permissions answer. Store, stage and the open store live in the URL.
      {
        path: 'stock/store-stages',
        lazy: async () => ({
          Component: (await import('@/features/stock/store-stages/StoreStagesPage')).default,
        }),
      },
      // Mini POS (oms 927, BackOffice spec 4032 / doors 4043) - the operations lead's assignments, pharmacies and item
      // lists. Behind `MiniPosAdmin:03`; every change behind `MiniPosAdmin:06`.
      {
        path: 'mini-pos/assignments',
        lazy: async () => ({ Component: (await import('@/features/mini-pos/assignments/MiniPosAssignmentsPage')).default }),
      },
      {
        path: 'mini-pos/stores',
        lazy: async () => ({ Component: (await import('@/features/mini-pos/stores/MiniPosStoresPage')).default }),
      },
      {
        path: 'mini-pos/items',
        lazy: async () => ({ Component: (await import('@/features/mini-pos/items/MiniPosItemsPage')).default }),
      },
      // The Mini POS scorecard (oms 930, BackOffice 4075) - the panel's money test and the weekly review. Behind its own
      // report grant, `MiniPosScorecard:03`.
      {
        path: 'mini-pos/scorecard',
        lazy: async () => ({ Component: (await import('@/features/mini-pos/scorecard/MiniPosScorecardPage')).default }),
      },
      // Demand planning (BackOffice specs 4700, 4714, 4715): the whole area at `/demand-planning/*` — its leaves live in
      // `./demand-planning-routes` (oms 1029).
      demandPlanningRoute,
      // Special requests (oms 1047, BackOffice spec 4780): the whole area at `/special-requests/*`, in `./special-requests-routes`.
      specialRequestsRoute,
      // Store targets (oms 1064, BackOffice spec 4974): the whole area at `/store-targets/*`, in `./store-targets-routes`.
      storeTargetsRoute,
      // Field visits (oms 1061, BackOffice spec 4966): the whole area at `/field-visits/*`, in `./field-visits-routes`.
      fieldVisitsRoute,
      // Stock health (oms 912, BackOffice spec 4011 / door 4012) - whether batch stock is in good shape, one tile per
      // signal, re-read every minute. Behind its own key, `StockHealth:03`.
      {
        path: 'stock/health',
        lazy: async () => ({
          Component: (await import('@/features/stock/stock-health/StockHealthPage')).default,
        }),
      },
      // The stock console (oms 940-945, BackOffice spec 4157) - every store's stock, held and reserved, searched down to
      // the batch. Read-only, behind its own key, `StockConsole:03`. Each console ticket adds its page here.
      {
        path: 'stock/console',
        lazy: async () => ({ Component: (await import('@/features/stock/stock-console/StockConsolePage')).default }),
      },
      {
        // oms 941: one store — its header read fresh, its lists searched only when asked.
        path: 'stock/console/store/:store',
        lazy: async () => ({ Component: (await import('@/features/stock/stock-console/StorePage')).default }),
      },
      {
        // oms 942: Feeds and switches — the facts that belong to no store, read once.
        path: 'stock/console/fleet',
        lazy: async () => ({ Component: (await import('@/features/stock/stock-console/FleetPage')).default }),
      },
      {
        // oms 943: one item at one store — its sum written out, its tabs each read on opening.
        path: 'stock/console/store/:store/item/:item',
        lazy: async () => ({ Component: (await import('@/features/stock/stock-console/ItemPage')).default }),
      },
      {
        // BackOffice 4277: inventory control's list of a store's expiry fallback takes — read only when asked.
        path: 'stock/console/fallback',
        lazy: async () => ({ Component: (await import('@/features/stock/stock-console/FallbackPage')).default }),
      },
      {
        // oms 943: Find an item or a batch across the fleet — searched only when asked.
        path: 'stock/console/find',
        lazy: async () => ({ Component: (await import('@/features/stock/stock-console/FindPage')).default }),
      },
      // Organisation (BackOffice spec 4456; oms 1001-1005): the hierarchy board behind `Organisation:03`, store duty behind
      // `StoreDuty:03`. Store duty keeps its tab and store in the URL (`?tab=&store=`).
      {
        path: 'organisation/hierarchy',
        lazy: async () => ({ Component: (await import('@/features/organisation/hierarchy-board/HierarchyBoardPage')).default }),
      },
      {
        path: 'organisation/store-duty',
        lazy: async () => ({ Component: (await import('@/features/organisation/store-duty/StoreDutyPage')).default }),
      },
      // Store card (BackOffice spec 4682, ticket 4685): behind `StoreCard:03`; the open card and the search in the URL.
      {
        path: 'organisation/store-card',
        lazy: async () => ({ Component: (await import('@/features/organisation/store-card/StoreCardPage')).default }),
      },
      // The Dispatch board (ticket 541, BackOffice spec 2952) — HQ watches competed deliveries on callout
      // and releases a locked one, behind `canOpenDispatchBoard` on the one permissions answer. Filters
      // `?channel=&city=&store=` live in the URL.
      {
        path: 'oms/dispatch-board',
        lazy: async () => ({
          Component: (await import('@/features/oms/dispatch-board/DispatchBoardPage')).default,
        }),
      },
      // Road distance (Shadow) (ticket 859, BackOffice spec 3460 / door 3470) — what deciding by road would have
      // changed, counts only, behind the board's own `canOpenDispatchBoard`. `?from=&to=&type=` in the URL.
      {
        path: 'oms/dispatch-board/road-shadow',
        lazy: async () => ({
          Component: (await import('@/features/oms/dispatch-board/RoadShadowPage')).default,
        }),
      },
      // Serving lists (ticket 567, BackOffice spec 3042) — every list and the delivery types pointing at it,
      // behind `canViewServingLists` on the one permissions answer. A row opens `/oms/serving-lists/:id` (568).
      {
        path: 'oms/serving-lists',
        lazy: async () => ({
          Component: (await import('@/features/oms/serving-lists/ServingListsPage')).default,
        }),
      },
      // A serving list's detail (ticket 568): the header, then Members (568) and History (571) tabs, `?tab=`.
      {
        path: 'oms/serving-lists/:servingListId',
        lazy: async () => ({
          Component: (await import('@/features/oms/serving-lists/ServingListPage')).default,
        }),
      },
      // Pick support (ticket 496, BackOffice brief 2691) — HQ support finds a delivery from any number
      // and reads its diagnosis, behind `canOpenPickSupport` on the shared OMS probe. `?key=` is the
      // number looked up.
      {
        path: 'oms/pick-support',
        lazy: async () => ({
          Component: (await import('@/features/oms/pick-support/PickSupportPage')).default,
        }),
      },
      // Donor requests (ticket 431, spec 430) — every store's donor asks, behind its own flag on
      // the shared OMS probe. `?request=<no>` seeds a one-request search (434's link).
      {
        path: 'oms/donor-requests',
        lazy: async () => ({
          Component: (await import('@/features/oms/donor-requests/DonorRequestsPage')).default,
        }),
      },
      // Failed donor transfers (ticket 434, spec 430) — HQ inventory's work queue, behind its own
      // flag on the shared OMS probe.
      {
        path: 'oms/failed-donor-transfers',
        lazy: async () => ({
          Component: (await import('@/features/oms/failed-donor-transfers/FailedDonorTransfersPage')).default,
        }),
      },
      // HQ prescription sessions (tickets 545-548, BackOffice spec 2994) — no probe; the page names
      // the bare 403 of `BackOfficeScreen[PrescriptionSessionHq, 03]`.
      {
        path: 'oms/prescription-sessions',
        lazy: async () => ({
          Component: (await import('@/features/oms/prescription-sessions/PrescriptionSessionsPage')).default,
        }),
      },
      // Document payments (ticket 433, spec 430) — the WPF Document Payment Inquiry, behind its own
      // flag on the shared OMS probe.
      {
        path: 'oms/document-payments',
        lazy: async () => ({
          Component: (await import('@/features/oms/document-payments/DocumentPaymentsPage')).default,
        }),
      },
      // Cities & districts (ticket 436, spec 430) — the WPF City and District inquiries, behind
      // their own flag on the shared OMS probe.
      {
        path: 'oms/geography',
        lazy: async () => ({
          Component: (await import('@/features/oms/geography/GeographyPage')).default,
        }),
      },
      // Document source users (ticket 438, spec 430) — the WPF Document source users inquiry and
      // import, behind their own flags on the shared OMS probe.
      {
        path: 'oms/document-source-users',
        lazy: async () => ({
          Component: (await import('@/features/oms/document-source-users/DocumentSourceUsersPage')).default,
        }),
      },
      {
        path: 'admin/ua-users',
        lazy: async () => ({
          Component: (await import('@/features/admin/ua-admin/UaAdminUsersPage')).default,
        }),
      },
      {
        path: 'admin/authz',
        lazy: async () => ({
          Component: (await import('@/features/admin/authz-admin/AuthzAdminPage')).default,
        }),
      },
      {
        path: 'admin/sessions',
        lazy: async () => ({
          Component: (await import('@/features/admin/active-sessions/ActiveSessionsPage')).default,
        }),
      },
      {
        path: 'admin/broadcast',
        lazy: async () => ({
          Component: (await import('@/features/admin/broadcast/BroadcastComposePage')).default,
        }),
      },
      // The release download queue (ticket 791, BackOffice spec 3396): read-only until 792 adds the controls.
      {
        path: 'admin/release-queue',
        lazy: async () => ({
          Component: (await import('@/features/admin/release-queue/ReleaseQueuePage')).default,
        }),
      },
      // The store sync console (spec 444, ticket 445): the Fleet page, and one store's page
      // (446), the fleet-wide audit (447) and commands (448), the New store wizard and Sync
      // pending (449), all under the same `/admin/sync` prefix.
      {
        path: 'admin/sync',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/FleetPage')).default,
        }),
      },
      // The mirror drain (oms 931, BackOffice 4091): is the mirror winning, and since when has it not been?
      {
        path: 'admin/sync/mirror',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/MirrorDrainPage')).default,
        }),
      },
      {
        path: 'admin/sync/links',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/LinkHealthPage')).default,
        }),
      },
      {
        path: 'admin/sync/store/:code',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/StorePage')).default,
        }),
      },
      // The fleet's last passes, newest first, and how they ended: is the rail green or the network down?
      {
        path: 'admin/sync/passes',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/RecentPassesPage')).default,
        }),
      },
      {
        path: 'admin/sync/commands',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/CommandsPage')).default,
        }),
      },
      {
        path: 'admin/sync/audit',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/AuditPage')).default,
        }),
      },
      {
        path: 'admin/sync/new-store',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/NewStorePage')).default,
        }),
      },
      {
        path: 'admin/sync/pending',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/PendingPage')).default,
        }),
      },
      // The push objects and their enrolment (ticket 662): a page of the console, linked from its own nav.
      {
        path: 'admin/sync/objects',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/ObjectsPage')).default,
        }),
      },
      // The store scripts sent and each store's state (ticket 663): a page of the console, linked from its own nav.
      {
        path: 'admin/sync/scripts',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/ScriptsPage')).default,
        }),
      },
      // Receipt replay (spec 470, ticket 472): a page of the console, linked from its own nav, no menu leaf.
      {
        path: 'admin/sync/replay',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/ReplayPage')).default,
        }),
      },
      // The store databases against their size caps (oms 927, BackOffice spec 4016): the fleet, and one store's
      // database page (916–919 fill it). Pages of the console, linked from its own nav behind their own View grant.
      {
        path: 'admin/sync/database',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/store-db/StoreDbFleetPage')).default,
        }),
      },
      {
        path: 'admin/sync/database/:code',
        lazy: async () => ({
          Component: (await import('@/features/admin/sync-console/store-db/StoreDbStorePage')).default,
        }),
      },
      // Data sync (spec 558): the campaigns + profiles page (559) and one campaign's page (560;
      // a placeholder until then).
      {
        path: 'admin/data-sync',
        lazy: async () => ({
          Component: (await import('@/features/admin/data-sync/DataSyncPage')).default,
        }),
      },
      {
        path: 'admin/data-sync/campaigns/:campaignId',
        lazy: async () => ({
          Component: (await import('@/features/admin/data-sync/CampaignPage')).default,
        }),
      },
      // Data sync (spec 558, ticket 562): a report-only job's row-level changes (Operate).
      {
        path: 'admin/data-sync/jobs/:jobId/changes',
        lazy: async () => ({
          Component: (await import('@/features/admin/data-sync/ChangesPage')).default,
        }),
      },
      // Document-type configuration (BackOffice spec 3148, ticket 3149): the list and one type's grouped settings.
      {
        path: 'admin/doc-types',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/DocumentTypesPage')).default,
        }),
      },
      // Config changes (ticket 3152): the whole change log, filtered, paged, exported.
      {
        path: 'admin/config-changes',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/ConfigChangesPage')).default,
        }),
      },
      // Document sources (ticket 3156): `?source=` picks one, `?tab=history` its History.
      {
        path: 'admin/document-sources',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/DocumentSourcesPage')).default,
        }),
      },
      // Action types per document category (ticket 3155): `?category=` picks it, `?tab=history` its History.
      {
        path: 'admin/action-types',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/ActionTypesPage')).default,
        }),
      },
      // Delivery document types (ticket 3154): the list and one delivery type (`?tab=history` its History).
      {
        path: 'admin/delivery-types',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/DeliveryTypesPage')).default,
        }),
      },
      {
        path: 'admin/delivery-types/:deliveryType',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/DeliveryTypePage')).default,
        }),
      },
      {
        path: 'admin/doc-types/:documentType',
        lazy: async () => ({
          Component: (await import('@/features/admin/doc-type-config/DocumentTypePage')).default,
        }),
      },
      // The store engine switch (BackOffice spec 2737, ticket 517): HQ flips a store's promotion engine.
      {
        path: 'admin/engine-switch',
        lazy: async () => ({
          Component: (await import('@/features/admin/engine-switch/EngineSwitchPage')).default,
        }),
      },
      // The Nphies area (spec 209, tickets 211 + 212 + 213 + 214). More routes
      // join these under the same `/nphies/*` prefix as the wave lands; the check
      // form is slice 0 because its endpoint is the one that already ships.
      {
        // The list an agent lands on (212) — last 7 days, and the window is a
        // removable chip rather than a silent truncation.
        path: 'nphies/eligibility',
        lazy: async () => ({
          Component: (await import('@/features/nphies/eligibility/EligibilityListPage')).default,
        }),
      },
      {
        path: 'nphies/eligibility/new',
        lazy: async () => ({
          Component: (await import('@/features/nphies/eligibility/EligibilityCheckPage')).default,
        }),
      },
      {
        // One response as its own page (213) — a ROUTE, not a modal, so it
        // survives a refresh and can be linked to. It follows the static `new`
        // above; react-router ranks a static segment over a dynamic one either
        // way, so `/nphies/eligibility/new` can never be read as an id.
        path: 'nphies/eligibility/:id',
        lazy: async () => ({
          Component: (await import('@/features/nphies/eligibility/EligibilityDetailPage')).default,
        }),
      },
      {
        // The authorizations list (214) — the screen an agent lives on between
        // raising a request and its verdict. A SIBLING of the eligibility list
        // rather than a child of it: it is the other half of the area, not a
        // drill-down, and 216's detail joins it at `/nphies/authorizations/:id`.
        path: 'nphies/authorizations',
        lazy: async () => ({
          Component: (await import('@/features/nphies/authorizations/AuthorizationListPage'))
            .default,
        }),
      },
      {
        // The authorization form (217) — the effort's core, and a **session**
        // rather than a form: it opens a real engine transaction on mount and
        // abandons it on the way out. Addressed by the eligibility it is raised
        // from and the coverage that was chosen (`?from=&coverage=`, 213's seam),
        // so it can be reached days after the check. Static, so it precedes the
        // dynamic `:id` below — react-router ranks it first either way.
        path: 'nphies/authorizations/new',
        lazy: async () => ({
          Component: (await import('@/features/nphies/authorizations/AuthorizationFormPage'))
            .default,
        }),
      },
      {
        // Release approval number (751, BackOffice spec 3342) — support frees one
        // authorization's approval number by bundle Id. Its own feature (EN + AR), a
        // sibling of the authorizations list rather than a child of it.
        path: 'nphies/approval-release',
        lazy: async () => ({
          Component: (await import('@/features/nphies/approval-release/ReleaseApprovalNumberPage'))
            .default,
        }),
      },
      {
        // Undispense (898, BackOffice spec 3208) — the queue of pending and failed undispenses,
        // Retry, and the manual undispense of a fully returned authorization. `?authId=` is the
        // link from the release page's "undispense it first".
        path: 'nphies/undispense',
        lazy: async () => ({
          Component: (await import('@/features/nphies/undispense/UndispensePage')).default,
        }),
      },
      {
        // One authorization as its own page (216) — a ROUTE, not a modal, so it
        // survives a refresh and can be linked to, and it is opened from the
        // list's own Open column. It is where the payer's per-line reasons and
        // the attachments as submitted live, which is why there is no separate
        // rejection view anywhere in this area.
        path: 'nphies/authorizations/:id',
        lazy: async () => ({
          Component: (await import('@/features/nphies/authorizations/AuthorizationDetailPage'))
            .default,
        }),
      },
      // The Loyalty area (spec 231, ticket 233) — two routes, ONE component and
      // two states of it: the centred field, and a resolved member with the
      // field collapsed into a bar (227, variant B).
      //
      // 🚩 The URL holds the LoyId, never what was typed, so a refresh re-reads
      // by key and does not replay the resolution cascade — that runs on submit
      // only. There is no menu item yet: the screen is reachable by URL alone
      // until 234 adds the nav item WITH its key, so it never exists in
      // the nav ungated.
      {
        path: 'loy/members',
        lazy: async () => ({
          Component: (await import('@/features/loy/member/MemberLookupPage')).default,
        }),
      },
      {
        path: 'loy/members/:loyId',
        lazy: async () => ({
          Component: (await import('@/features/loy/member/MemberLookupPage')).default,
        }),
      },
      // Loyalty groups (BackOffice spec 3173, oms ticket 629) — HQ-only, behind `LoyaltyGroup:03`.
      {
        path: 'loy/groups',
        lazy: async () => ({
          Component: (await import('@/features/loy/groups/LoyGroupsPage')).default,
        }),
      },
      // One loyalty group (oms ticket 630): code read-only, names renamed; 631/632 add to it.
      {
        path: 'loy/groups/:groupId',
        lazy: async () => ({
          Component: (await import('@/features/loy/groups/LoyGroupPage')).default,
        }),
      },
      // The Collections area (spec 249, ticket 253) — a new top-level area at
      // `/collection/*`, one feature behind the Collections grants of the one permissions answer.
      // Four routes now; the two document routes
      // (`/collection/receipt/:collectionReceiptId`, `/collection/acr/:acrId`)
      // join under this same prefix with 251 and 252 — but OUTSIDE this
      // ProtectedLayout subtree, because a print page's entire body is the
      // document and the app chrome would print with it.
      //
      // 🚩 Each Page carries its OWN in-page guard on the SAME probe key the nav
      // leaf reads. The nav merely hides; a hand-typed URL is refused by the
      // screen's backstop here and, once the door lands, by the endpoint's grant
      // filter — which is the real boundary.
      {
        path: 'collection/collections',
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/CashCollectionsPage')).default,
        }),
      },
      {
        path: 'collection/acrs',
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/AcrsPage')).default,
        }),
      },
      {
        path: 'collection/deposits',
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/DepositsPage')).default,
        }),
      },
      {
        path: 'collection/attempts',
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/CollectionAttemptsPage')).default,
        }),
      },
      // Ready for collection (ticket 317, BackOffice 1994) — read-only, behind its OWN
      // grant (`CollectionReady`), same prefix, same probe, same in-page backstop.
      {
        path: 'collection/ready',
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/ReadyPage')).default,
        }),
      },
      // The area's one WRITE screen (BackOffice 1169): who serves each branch.
      // Behind its OWN grant — reading a collection list never implies rewriting
      // the master data those lists filter by — and, like the four above, behind
      // its own in-page backstop on the same probe key the nav leaf reads.
      {
        path: 'collection/assignment',
        lazy: async () => ({
          Component: (await import('@/features/collection/inquiry/CollectionAssignmentPage')).default,
        }),
      },
      // The accountant's settlement account (spec 267, ticket 268) — the area's
      // SIXTH route and its SECOND feature. Not a new area: same nav group, same
      // `/collection/*` prefix, same Collections grants, a further
      // grant on it (D1). Its own feature folder because it is its own screen with
      // its own doors — which is what pushed the shared probe up into
      // `@/core/collection/api`, a feature being unable to import a feature.
      //
      // 🔑 **FOUR screens under one prefix since ticket 283**, and the parent is the
      // gate plus the shared chrome. A path segment names *which* screen; a parameter
      // names what that screen is looking at (spec 282 D3) — which is why `?store=`
      // and `?entry=` are NOT routes: a branch's account is where you land from a
      // hit, a row or a phone call, not a nav destination. Every 269-era address
      // therefore still works, untouched.
      //
      // The children are lazy in their own right, so the ledger's grid is not in the
      // chunk a reader downloads to look at the door — and an unmatched child is not
      // mounted, so it issues no call (254's rule, kept).
      //
      // ⚠️ The pre-283 `?view=` addresses are redirected by `SettlementPage` rather
      // than by a route: the shim reads a parameter, and a route matches a path.
      {
        path: 'collection/settlement',
        lazy: async () => ({
          Component: (await import('@/features/collection/settlement/SettlementPage')).default,
        }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('@/features/collection/settlement/SettlementOverview'))
                .default,
            }),
          },
          {
            // The ageing lane (spec 282). An empty shell until 285 draws it — the
            // address exists first so the nav (284) points at a screen rather than
            // at a 404, and so the lane is built once rather than addressed twice.
            path: 'open',
            lazy: async () => ({
              Component: (await import('@/features/collection/settlement/OpenSettlements')).default,
            }),
          },
          {
            path: 'ledger',
            lazy: async () => ({
              Component: (await import('@/features/collection/settlement/LedgerView')).default,
            }),
          },
          {
            // The month's audit, uploaded — and with `?batch=`, that batch's
            // withdrawal. One screen, because *"finance sent the wrong file"* is
            // answered where the file was sent from.
            path: 'upload',
            lazy: async () => ({
              Component: (await import('@/features/collection/settlement/UploadView')).default,
            }),
          },
        ],
      },
      // The Reports area (spec 261, ticket 263) — a new top-level area at
      // `/reports/*`, one feature behind its grant on the one permissions answer. The
      // area is the point as much as the screen is: the render rail was designed
      // reusable (1042 D1), so the folder that will hold the second report screen
      // is worth creating with the first.
      //
      // 🚩 The Page carries its OWN in-page guard on the SAME probe key the nav
      // leaf reads. The nav merely hides; a hand-typed URL is refused by the
      // screen's backstop here and by the endpoint's grant filter — a bare 403
      // with no body at all, which is the real boundary.
      {
        path: 'reports/invoice',
        lazy: async () => ({
          Component: (await import('@/features/reports/retail-invoice/RetailInvoicePage')).default,
        }),
      },
      // The IDoc Inspector (spec 1386, ticket 296) — the Reports area's SECOND
      // screen, and the reason that area was worth creating with the first. A
      // keyed lookup that renders a document and serves a download, which is
      // the retail-invoice shape; it opens no new nav group, so it opens no new
      // area folder either.
      //
      // 🚩 Its OWN grant, its own probe key: sharing an area, a URL prefix and a
      // namespace with Invoices does not mean sharing a permission. The Page
      // carries its own in-page guard on the same probe key its nav leaf reads,
      // and the endpoint's grant filter is the real boundary.
      {
        path: 'reports/idoc-inspector',
        lazy: async () => ({
          Component: (await import('@/features/reports/idoc-inspector/IDocInspectorPage')).default,
        }),
      },
      // The SAP export console (BackOffice spec 2579, ticket 461) — the Reports area's third
      // screen, beside the IDoc inspector and NOT under Admin (the sync console's drives hold
      // Store sync as the last Admin leaf). The entry is the fleet (463); the store page (464)
      // and the double-send list (465) are placeholders until they land; the store-day is the
      // console's deepest view. Its own grant and probe key; each Page guards itself on that
      // key, and the doors' grant filter is the real boundary.
      // The Reporting console (BackOffice spec 4822, ticket 4830): `/reporting/*` is the Reporting group's area. The page
      // guards itself, and every report is invisible until its run grant is held (the catalogue door filters).
      {
        path: 'reporting/console',
        lazy: async () => ({
          Component: (await import('@/features/reporting/reporting-console/ReportingConsolePage')).default,
        }),
      },
      // My reports & exports and the result viewer (ticket 4831): owner-scoped pages; the viewer's detail door checks
      // the report's run grant.
      {
        path: 'reporting/runs',
        lazy: async () => ({
          Component: (await import('@/features/reporting/my-reports/MyReportsPage')).default,
        }),
      },
      {
        path: 'reporting/runs/:jobId',
        lazy: async () => ({
          Component: (await import('@/features/reporting/my-reports/RunResultPage')).default,
        }),
      },
      // Report runs (audit) (BackOffice spec 4822, ticket 4833): every user's runs for an auditor, and any run in the
      // viewer through the audit doors. The pages guard themselves on ReportJobAudit:03; the doors' route filter is the
      // real boundary.
      {
        path: 'reporting/audit',
        lazy: async () => ({
          Component: (await import('@/features/reporting/report-audit/ReportAuditPage')).default,
        }),
      },
      {
        path: 'reporting/audit/:jobId',
        lazy: async () => ({
          Component: (await import('@/features/reporting/report-audit/AuditRunPage')).default,
        }),
      },
      // Running reports (BackOffice spec 4822, ticket 4834): the admin's live view, cancel with a reason, pause a source.
      // The page guards itself on ReportJobAdmin:03; the doors' route filter is the real boundary.
      {
        path: 'reporting/running',
        lazy: async () => ({
          Component: (await import('@/features/reporting/running-reports/RunningReportsPage')).default,
        }),
      },
      // Folders & permissions (BackOffice spec 4822, ticket 4835): the admin files reports into folders. The page guards
      // itself on ReportJobAdmin:03; the doors' route filter is the real boundary.
      {
        path: 'reporting/folders',
        lazy: async () => ({
          Component: (await import('@/features/reporting/report-folders/ReportFoldersPage')).default,
        }),
      },
      {
        path: 'reports/sap-export',
        lazy: async () => ({
          Component: (await import('@/features/reports/sap-export-console/SapExportPage')).default,
        }),
      },
      {
        path: 'reports/sap-export/store/:code',
        lazy: async () => ({
          Component: (await import('@/features/reports/sap-export-console/StorePage')).default,
        }),
      },
      {
        path: 'reports/sap-export/double-sends',
        lazy: async () => ({
          Component: (await import('@/features/reports/sap-export-console/DoubleSendsPage')).default,
        }),
      },
      {
        path: 'reports/sap-export/store/:code/day/:day',
        lazy: async () => ({
          Component: (await import('@/features/reports/sap-export-console/StoreDayPage')).default,
        }),
      },
      // The call-center console (ticket 162) joins the shell (spec 380 C1, ticket 407):
      // the rail and the top bar like every screen, the rail as the user's own
      // preference left it (collapsed unless they pinned it open). It lays itself
      // out to the content height, its basket and receipt scrolling in their own
      // columns, so it fills the content area rather than scrolling the page.
      {
        path: 'callcenter',
        handle: FILL_CONTENT,
        lazy: async () => ({
          Component: (await import('@/features/callcenter/console/CallCenterConsolePage')).default,
        }),
      },
      {
        path: 'pricing/simulation',
        lazy: async () => ({
          Component: (await import('@/features/pricing/simulation/SimulationPage')).default,
        }),
      },
      {
        path: 'pricing/bonus-buy-download',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-download/BonusBuyDownloadPage')).default,
        }),
      },
      {
        path: 'pricing/bonus-buy-inquiry',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-inquiry/BonusBuyInquiryPage')).default,
        }),
      },
      // Bonus Buy Maintenance (BackOffice spec 2374, ticket 416): the promotion list, a
      // promotion's Bonus Buy Overview, and the editor page under it (ticket 417).
      {
        path: 'pricing/bonus-buy-maintenance',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-maintenance/BonusBuyMaintenancePage')).default,
        }),
      },
      {
        path: 'pricing/bonus-buy-maintenance/:promoNumber',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-maintenance/PromotionPage')).default,
        }),
      },
      {
        path: 'pricing/bonus-buy-maintenance/:promoNumber/bonus-buy/new',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-maintenance/BonusBuyEditorPage')).default,
        }),
      },
      {
        path: 'pricing/bonus-buy-maintenance/:promoNumber/bonus-buy/:bbyNumber',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-maintenance/BonusBuyEditorPage')).default,
        }),
      },
      // Bonus Buy Bulk Change (oms 958, BackOffice spec 4190): Planned bonus buys' engine rules, previewed and applied in bulk.
      {
        path: 'pricing/bonus-buy-bulk-change',
        lazy: async () => ({
          Component: (await import('@/features/pricing/bonus-buy-bulk-change/BonusBuyBulkChangePage')).default,
        }),
      },
      {
        path: 'pricing/coupons',
        lazy: async () => ({
          Component: (await import('@/features/pricing/coupons/CouponsAdminPage')).default,
        }),
      },
      {
        path: 'pricing/coupon-support',
        lazy: async () => ({
          Component: (await import('@/features/pricing/coupons/CouponSupportPage')).default,
        }),
      },
      // The Materials area (BackOffice spec 2544, ticket 451). 🚩 `stock` and `gs1` are STATIC
      // segments, so React Router ranks them above the dynamic `:no` whatever their order here — a
      // material numbered "stock" is not a thing. `stock` is the stock check's own page (ticket
      // 453), `gs1` the GS1 check's (ticket 454) and `:no` a material's detail (ticket 452).
      {
        path: 'materials',
        lazy: async () => ({
          Component: (await import('@/features/materials/search/MaterialSearchPage')).default,
        }),
      },
      {
        path: 'stock/check',
        lazy: async () => ({
          Component: (await import('@/features/stock/stock-check/StockCheckPage')).default,
        }),
      },
      {
        path: 'materials/gs1',
        lazy: async () => ({
          Component: (await import('@/features/materials/gs1-check/Gs1CheckPage')).default,
        }),
      },
      {
        path: 'materials/:no',
        lazy: async () => ({
          Component: (await import('@/features/materials/detail/MaterialDetailPage')).default,
        }),
      },
      // The Deliverect area (BackOffice spec 2615, ticket 477). 478, 479 and 482 add their own
      // routes under `/deliverect/*` with their pages — a leaf never routes to a page not built yet.
      {
        path: 'deliverect/stores',
        lazy: async () => ({
          Component: (await import('@/features/deliverect/stores/StoresPage')).default,
        }),
      },
      {
        path: 'deliverect/orders',
        lazy: async () => ({
          Component: (await import('@/features/deliverect/orders/OrdersPage')).default,
        }),
      },
      {
        path: 'deliverect/catalog',
        lazy: async () => ({
          Component: (await import('@/features/deliverect/catalog/CatalogPage')).default,
        }),
      },
      {
        path: 'deliverect/terms',
        lazy: async () => ({
          Component: (await import('@/features/deliverect/terms/TermsPage')).default,
        }),
      },
      // The HungerStation area (BackOffice spec 3028, ticket 551) — the DIRECT rail: Stores (551),
      // Materials (555) and Orders (556), each its own page.
      {
        path: 'hungerstation/stores',
        lazy: async () => ({
          Component: (await import('@/features/hungerstation/stores/StoresPage')).default,
        }),
      },
      {
        path: 'hungerstation/materials',
        lazy: async () => ({
          Component: (await import('@/features/hungerstation/materials/MaterialsPage')).default,
        }),
      },
      {
        path: 'hungerstation/orders',
        lazy: async () => ({
          Component: (await import('@/features/hungerstation/orders/OrdersPage')).default,
        }),
      },
      // HungerStation promotions (BackOffice spec 3201, ticket 665): made here, sent to HungerStation.
      {
        path: 'hungerstation/promotions',
        lazy: async () => ({
          Component: (await import('@/features/hungerstation/promotions/PromotionsPage')).default,
        }),
      },
      // The Hybris stock area (BackOffice spec 3447, ticket 847) — OMS sends ATP to Hybris's hot
      // folder: Stores (847), Materials (848) and Pushes (849), each its own page.
      {
        path: 'stock/hybris/stores',
        lazy: async () => ({
          Component: (await import('@/features/stock/hybris-stores/StoresPage')).default,
        }),
      },
      {
        path: 'stock/hybris/materials',
        lazy: async () => ({
          Component: (await import('@/features/stock/hybris-materials/MaterialsPage')).default,
        }),
      },
      {
        path: 'stock/hybris/pushes',
        lazy: async () => ({
          Component: (await import('@/features/stock/hybris-pushes/PushesPage')).default,
        }),
      },
      // Rule campaigns (BackOffice spec 2737, ticket 501) — a new area at `/campaigns/*`. The
      // Promotions list (ticket 534, BackOffice brief 2848: `/campaigns` lists the promotions, no
      // longer every campaign), a promotion's page, then one campaign's workspace: a shell with the campaign's own menu and its pages as children
      // (the dashboard is the index; 504+ add `rules`, `settings/:page`, `coupons`, `versions`).
      // Static leaves (`/campaigns/priority`, `/campaigns/simulator`, …) are declared BESIDE
      // `campaigns/:id` as their slices land — react-router ranks a static segment above `:id`.
      // No client gate yet (no Ua permission exists until BackOffice 2759); the doors fail closed.
      {
        path: 'campaigns',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/promotions/PromotionsPage')).default,
        }),
      },
      {
        // A promotion's page and the no-promotion page (ticket 534 routes the list's rows here; 535
        // lists their campaigns): one component, static leaves beside `campaigns/:id`.
        path: 'campaigns/promotions/:promotionCode',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/promotions/PromotionPage')).default,
        }),
      },
      {
        path: 'campaigns/no-promotion',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/promotions/PromotionPage')).default,
        }),
      },
      {
        // Priority: the evaluation order, base list and groups (ticket 513) — a static leaf beside
        // `campaigns/:id`, which react-router ranks above the param.
        path: 'campaigns/priority',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/priority/PriorityPage')).default,
        }),
      },
      {
        // The rule engine's dry run (ticket 514) — a static leaf beside `campaigns/:id`. Distinct from
        // Pricing's bonus-buy Simulation, which is the other engine.
        path: 'campaigns/simulator',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/simulator/SimulatorPage')).default,
        }),
      },
      {
        // Support's customer sessions (ticket 518): the list, then one session by its sale id. Both
        // are static leaves beside `campaigns/:id`, which react-router ranks above the param.
        path: 'campaigns/sessions',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/sessions/SessionsPage')).default,
        }),
      },
      {
        path: 'campaigns/sessions/:saleId',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/sessions/SessionPage')).default,
        }),
      },
      {
        // Support's look-ups (ticket 519): a coupon code, and a member's wallet, balance and budgets
        // used. Static leaves beside `campaigns/:id`, which react-router ranks above the param.
        path: 'campaigns/coupon-finder',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/coupon-finder/CouponFinderPage')).default,
        }),
      },
      {
        path: 'campaigns/customers',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/customers/CustomersPage')).default,
        }),
      },
      {
        // Campaign upload (ticket 530, BackOffice ADR 0097): one workbook for one promotion, read all or
        // none. A static leaf beside `campaigns/:id`, which react-router ranks above the param.
        path: 'campaigns/upload',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/uploads/CampaignUploadPage')).default,
        }),
      },
      {
        // The approver's campaign uploads (ticket 532): every promotion's upload, and one opened beside
        // what is live, activated or sent back as a whole. Static leaves beside `campaigns/:id`.
        path: 'campaigns/uploads',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/uploads/UploadsPage')).default,
        }),
      },
      {
        path: 'campaigns/uploads/:promotionCode',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/uploads/UploadPage')).default,
        }),
      },
      {
        path: 'campaigns/:id',
        lazy: async () => ({
          Component: (await import('@/features/campaigns/workspace/CampaignWorkspacePage')).default,
        }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('@/features/campaigns/workspace/DashboardPage')).default,
            }),
          },
          {
            path: 'rules',
            lazy: async () => ({
              Component: (await import('@/features/campaigns/workspace/RulesPage')).default,
            }),
          },
          {
            // Settings ▸ Details, Schedule, Audience, Features, Offline (ticket 509); a bare
            // `settings` or an unknown page opens Details. A splat, not `:page`: the crumb's record
            // is the route's last named param, which must stay the campaign's id.
            path: 'settings/*',
            lazy: async () => ({
              Component: (await import('@/features/campaigns/workspace/SettingsPage')).default,
            }),
          },
          {
            // Coupons: the codes, filters, and Create coupons with the batch id shown (ticket 515).
            path: 'coupons',
            lazy: async () => ({
              Component: (await import('@/features/campaigns/workspace/CouponsPage')).default,
            }),
          },
          {
            // Versions: every published version, and restore one as a new draft (ticket 512).
            path: 'versions',
            lazy: async () => ({
              Component: (await import('@/features/campaigns/workspace/VersionsPage')).default,
            }),
          },
        ],
      },
      // Insurance rules (BackOffice spec 3126, oms 607): the whole area at `/insurance-rules/*` — its leaves
      // live in `./insurance-rules-routes`, so 608–617 add their pages there, never here.
      insuranceRulesRoute,
      // The Stock area's old addresses (see STOCK_MOVES).
      ...STOCK_MOVES.map(([path, to]) => ({ path, loader: movedTo(to) })),
      // Insurance (BackOffice spec 4050, oms 922): the whole area at `/insurance/*` — its leaves live in
      // `./insurance-routes`, so 923 and 924 add their pages there, never here.
      insuranceRoute,
      // Returns (BackOffice spec 4212, ticket 4224): the whole area at `/returns/*` — its leaves live in `./returns-routes`.
      returnsRoute,
      // POS (BackOffice spec 4695, oms 1013): the whole area at `/pos/*` — its leaves live in `./pos-routes`.
      posRoute,
      // Wasfaty (BackOffice spec 5005, oms 1066): the whole area at `/wasfaty/*` — its leaves live in `./wasfaty-routes`.
      wasfatyRoute,
      { path: '*', element: <Navigate to="/" replace /> },
    ]),
  },
].map((route) => ('errorElement' in route ? route : { ...route, errorElement: <RouteError /> })))

setNavigator((to) => {
  void router.navigate(to)
})

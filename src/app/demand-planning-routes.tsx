import { Navigate, type RouteObject } from 'react-router'
import { DEAD_STOCK_FIGURES_PATH, DEAD_STOCK_PATH, DEAD_STOCK_RETURNS_PATH, DEAD_STOCK_SELLS_NOWHERE_PATH, TRANSFER_PROPOSALS_PATH } from '@/core/demand-planning-routes'

/**
 * The demand planning area's routes (BackOffice specs 4700, 4714, 4715, 4716). ONE entry in `app/router.tsx` mounts this layout
 * at `/demand-planning`; every leaf of the area lives HERE (oms 1029 moved them out of the router unchanged, so every
 * address the area had keeps opening its page — `features/demand-planning/runs/routes.test.ts`).
 *
 * A pathless layout (no component: react-router renders an `<Outlet>`), so the children are plain leaves.
 */
export const demandPlanningRoute: RouteObject = {
  path: 'demand-planning',
  children: [
    // oms 1029: `/demand-planning` opens Today, the area's first page.
    { index: true, element: <Navigate to="today" replace /> },
    // Today (oms 1029, BackOffice 4735): for a day, each warehouse's run and release, what waits for the reader and the first
    // shortages coming. Behind `DemandPlanning:03`.
    {
      path: 'today',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/TodayPage')).default }),
    },
    // Runs (oms 1018, BackOffice spec 4700 / ticket 4703): start the auto order on the server and watch each store finish.
    // Behind `DemandPlanning:03` (the start form `:06`).
    {
      path: 'runs',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/RunsPage')).default }),
    },
    // A run's order by store, and its file (oms 1019, BackOffice 4704).
    {
      path: 'runs/:runId/order',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/OrderPage')).default }),
    },
    // A run's release, its removed lines and the file (oms 1020, BackOffice 4706 / 4708).
    {
      path: 'runs/:runId/release',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ReleasePage')).default }),
    },
    // Unmet demand (oms 1020, BackOffice 4710) and the side-by-side with the desktop's orders (4709).
    {
      path: 'unmet',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/UnmetPage')).default }),
    },
    {
      path: 'comparison',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ComparisonPage')).default }),
    },
    // Why this quantity (oms 1030, BackOffice 4726): `?store=&item=&day=&run=`, opened from an Order page line.
    {
      path: 'why',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/WhyPage')).default }),
    },
    // The test bench (oms 1049, BackOffice spec 4791): replay a past period under each method and compare the scores, and a
    // store's speed classes. `?run=` opens one run. Behind `DemandPlanning:03` (the start form `:06`).
    {
      path: 'bench',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/BenchPage')).default }),
    },
    // Masters (oms 1032, BackOffice 4729, 4726, 4730): a store's or a cluster's item list with its exceptions, and the cover
    // settings of a store and item. Every change is a change request.
    {
      path: 'item-lists',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ItemListsPage')).default }),
    },
    {
      path: 'cover',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/CoverPage')).default }),
    },
    // Blocks and uplifts (oms 1031, BackOffice 4727 / 4728 / 4730): `?tab=&kind=&page=&store=&item=`, and the form that
    // proposes a new one as a change request.
    {
      path: 'blocks',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/BlocksPage')).default }),
    },
    // Change requests (oms 1033, BackOffice 4730 / 4731 / 4734): the list in tabs (waiting, approved, refused, measured), and
    // one request with its effect, approved or refused.
    {
      path: 'changes',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ChangesPage')).default }),
    },
    {
      path: 'changes/:requestId',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ChangePage')).default }),
    },
    // Supply ahead (oms 1022, BackOffice spec 4714 / 4718, 4719): each supplier's real lead time, and what is on its way to a
    // warehouse. The warehouse picked on one is the other's.
    {
      path: 'suppliers',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/SuppliersPage')).default }),
    },
    {
      path: 'inbound',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/InboundPage')).default }),
    },
    // Supply ahead (oms 1023, BackOffice spec 4714 / 4722, 4724): the items that run out before their next delivery, and an
    // item's stock projected by day for 28 days.
    {
      path: 'shortages',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ShortagesPage')).default }),
    },
    {
      path: 'projection',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ProjectionPage')).default }),
    },
    // Other orders (oms 1035, BackOffice spec 4716 / 4738): manual orders, entered with a reason, approved
    // by another planner, drawn into each store's next release. Behind `DemandPlanningOtherOrders:03`. 1036-1038 add here.
    {
      path: 'other-orders/manual',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/other-orders/ManualOrdersPage')).default }),
    },
    // Urgent requests (oms 1038, BackOffice 4743): the planner's list (`DemandPlanningUrgent:03`), and the store's own page
    // (`:01`), where a store user raises a request for the stores listed for them and reads the answers.
    {
      path: 'other-orders/urgent',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/other-orders/UrgentRequestsPage')).default }),
    },
    {
      path: 'other-orders/urgent/store',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/other-orders/UrgentStorePage')).default }),
    },
    // oms 1036 (BackOffice 4740 / 4741 / 4744): plan a push, see it store by store, approve it, read how it sold.
    // Behind `DemandPlanningPushes:03`.
    {
      path: 'other-orders/pushes',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/other-orders/PushesPage')).default }),
    },
    // oms 1037 (BackOffice 4742): a new store's opening order, reviewed and released in parts. Behind `DemandPlanningOpening:03`.
    {
      path: 'other-orders/opening',
      lazy: async () => ({ Component: (await import('@/features/demand-planning/other-orders/OpeningOrdersPage')).default }),
    },
    // Transfer proposals (oms 1039, BackOffice spec 4717; routes 4749, 4750, 4752): the night's trips from store to store,
    // approved or refused, and followed to the receipt. Behind `DemandPlanningTransfers:01`. The path is oms 1040's
    // `TRANSFER_PROPOSALS_PATH` (the unmet-demand and command-center links open it), read with `?day=&store=&region=&trip=`.
    {
      path: TRANSFER_PROPOSALS_PATH.slice('/demand-planning/'.length),
      lazy: async () => ({ Component: (await import('@/features/demand-planning/runs/ProposalsPage')).default }),
    },
    // Dead stock (oms 1051, BackOffice spec 4802; routes 4803, 4805, 4806): a store's list with each line's route, and the
    // returns to the warehouse, approved or refused and followed to the receipt. Behind `DemandPlanningDeadStock:01`.
    {
      path: DEAD_STOCK_PATH.slice('/demand-planning/'.length),
      lazy: async () => ({ Component: (await import('@/features/demand-planning/dead-stock/DeadStockPage')).default }),
    },
    {
      path: DEAD_STOCK_RETURNS_PATH.slice('/demand-planning/'.length),
      lazy: async () => ({ Component: (await import('@/features/demand-planning/dead-stock/ReturnsPage')).default }),
    },
    // oms 1052 (BackOffice 4810, 4809): the chain's figures with the ledger, and the items that sell nowhere with the
    // category manager's mark. The same view grant; each page says "switched off" when its own part is.
    {
      path: DEAD_STOCK_FIGURES_PATH.slice('/demand-planning/'.length),
      lazy: async () => ({ Component: (await import('@/features/demand-planning/dead-stock/FiguresPage')).default }),
    },
    {
      path: DEAD_STOCK_SELLS_NOWHERE_PATH.slice('/demand-planning/'.length),
      lazy: async () => ({ Component: (await import('@/features/demand-planning/dead-stock/SellsNowherePage')).default }),
    },
  ],
}

import { Navigate, type RouteObject } from 'react-router'

/**
 * The store targets area's routes (BackOffice spec 4974): ONE entry in `app/router.tsx` mounts this layout at
 * `/store-targets`; every leaf of the area lives here. Oms 1064: the change requests (a store's list and ask, one request,
 * the approvers' list, the target owner's list and the reasons). Web 1063: the target owner's month, a store's month and its
 * correction, the month's corrections by area, a store user's own target. Paths in
 * `@/core/store-targets/routes`.
 */
export const storeTargetsRoute: RouteObject = {
  path: 'store-targets',
  children: [
    { index: true, element: <Navigate to="requests" replace /> },
    // The requests the reader reads (oms 1064): a store's, or every store's. Any of the requests' grants.
    {
      path: 'requests',
      lazy: async () => ({ Component: (await import('@/features/store-targets/requests/StoreTargetRequestsPage')).default }),
    },
    // Ask for a change (oms 1064). Behind `StoreTargetRequests:01`.
    {
      path: 'requests/new',
      lazy: async () => ({ Component: (await import('@/features/store-targets/requests/AskChangePage')).default }),
    },
    // One request (oms 1064): its steps with who and when, its files, and the acts its state allows the reader.
    {
      path: 'requests/:requestId',
      lazy: async () => ({ Component: (await import('@/features/store-targets/requests/RequestPage')).default }),
    },
    // Waiting for me (oms 1064): the supervisor's and the area manager's steps. Behind `StoreTargetRequests:02`.
    {
      path: 'approvals',
      lazy: async () => ({ Component: (await import('@/features/store-targets/requests/ApprovalsPage')).default }),
    },
    // The target owner's approved requests to answer (oms 1064). Behind `StoreTargets:02`.
    {
      path: 'answers',
      lazy: async () => ({ Component: (await import('@/features/store-targets/requests/AnswersPage')).default }),
    },
    // The reasons, with "needs a file" (oms 1064). Behind `StoreTargets:02`.
    {
      path: 'reasons',
      lazy: async () => ({ Component: (await import('@/features/store-targets/requests/ReasonsPage')).default }),
    },
    // The target owner's month (web 1063): load, checks, compare, publish. `StoreTargets:02|03`.
    {
      path: 'month',
      lazy: async () => ({ Component: (await import('@/features/store-targets/month/MonthPage')).default }),
    },
    // A store's month (web 1063): now, its versions, its corrections; and its correction, answering a request (1064's hook).
    {
      path: 'store',
      lazy: async () => ({ Component: (await import('@/features/store-targets/month/StoreMonthPage')).default }),
    },
    {
      path: 'correct',
      lazy: async () => ({ Component: (await import('@/features/store-targets/month/StoreMonthPage')).default }),
    },
    // A month's corrections by area (web 1063). Any reader of targets, within their reach.
    {
      path: 'corrections',
      lazy: async () => ({ Component: (await import('@/features/store-targets/month/CorrectionsPage')).default }),
    },
    // A store user's own target and its parts (web 1063), at a till's width.
    {
      path: 'mine',
      lazy: async () => ({ Component: (await import('@/features/store-targets/month/MyTargetPage')).default }),
    },
  ],
}

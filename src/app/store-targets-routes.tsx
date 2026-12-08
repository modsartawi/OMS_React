import { Navigate, type RouteObject } from 'react-router'

/**
 * The store targets area's routes (BackOffice spec 4974): ONE entry in `app/router.tsx` mounts this layout at
 * `/store-targets`; every leaf of the area lives here. Oms 1064: the change requests (a store's list and ask, one request,
 * the approvers' list, the target owner's list and the reasons). Web 1063 adds the target owner's month pages here. Paths in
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
  ],
}

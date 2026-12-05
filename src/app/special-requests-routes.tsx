import { Navigate, type RouteObject } from 'react-router'

/**
 * The special requests area's routes (BackOffice spec 4780): ONE entry in `app/router.tsx` mounts this layout at
 * `/special-requests`; every leaf of the area lives here. Oms 1047: the store's page, raising a request, one request's page.
 * Oms 1048 adds the insurance list, the purchasing list and all requests. Paths in `@/core/special-requests/routes`.
 */
export const specialRequestsRoute: RouteObject = {
  path: 'special-requests',
  children: [
    { index: true, element: <Navigate to="store" replace /> },
    // The store's requests (oms 1047): by state with age, an arrived one first. Behind `SpecialRequests:01` or `:03`.
    {
      path: 'store',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/StoreRequestsPage')).default }),
    },
    // Raise a request (oms 1047). Behind `SpecialRequests:01`.
    {
      path: 'store/new',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/RaiseRequestPage')).default }),
    },
    // One request (oms 1047): lines, events, documents, and the actions its state allows.
    {
      path: 'requests/:requestId',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/RequestPage')).default }),
    },
  ],
}

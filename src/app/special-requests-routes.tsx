import { Navigate, type RouteObject } from 'react-router'

/**
 * The special requests area's routes (BackOffice spec 4780): ONE entry in `app/router.tsx` mounts this layout at
 * `/special-requests`; every leaf of the area lives here. Oms 1047: the store's page, raising a request, one request's page.
 * Oms 1048: the insurance list, the purchasing list and all requests. Paths in `@/core/special-requests/routes`.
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
    // The insurance team's list (oms 1048): oldest first; approve, send back, refuse. Behind `SpecialRequestsInsurance:03`.
    {
      path: 'insurance',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/InsuranceListPage')).default }),
    },
    // Purchasing's list (oms 1048): lines waiting for stock; expected day, item number, refuse. Behind `SpecialRequestsPurchasing:03`.
    {
      path: 'purchasing',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/PurchasingListPage')).default }),
    },
    // All requests (oms 1048): every store's, filtered in the address. Behind `SpecialRequests:03`.
    {
      path: 'all',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/AllRequestsPage')).default }),
    },
    // Stock not collected (spec 4780 review R6): lines to return or transfer. Behind `SpecialRequests:01` or `:03`.
    {
      path: 'not-collected',
      lazy: async () => ({ Component: (await import('@/features/special-requests/requests/NotCollectedPage')).default }),
    },
  ],
}

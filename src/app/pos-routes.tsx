import { Navigate, type RouteObject } from 'react-router'

/**
 * The POS area's routes (BackOffice spec 4695, oms 1013). ONE entry in `app/router.tsx` mounts this layout at `/pos`;
 * every leaf of the area lives HERE, so a later slice adds its leaf to this file and never touches the router.
 *
 * A pathless layout (no component: react-router renders an `<Outlet>`), so the children are plain leaves.
 *
 * ⚠️ To keep parallel slices merge-clean: add your leaf under YOUR ticket's slot comment only.
 */
export const posRoute: RouteObject = {
  path: 'pos',
  children: [
    // `/pos` opens the first leaf.
    { index: true, element: <Navigate to="transactions" replace /> },

    // 1013 · POS transactions — the search (`?q=&store=&from=&to=`) and one transaction's console (`?tab=`). Read-only.
    {
      path: 'transactions',
      lazy: async () => ({ Component: (await import('@/features/pos/transactions/PosTransactionsPage')).default }),
    },
    {
      path: 'transactions/:transactionId',
      lazy: async () => ({ Component: (await import('@/features/pos/transactions/PosTransactionPage')).default }),
    },
  ],
}

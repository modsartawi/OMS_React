import { Navigate, type RouteObject } from 'react-router'
import { usePermissions } from '@/core/permissions'
import { wasfatyHome } from '@/layout/menu-wasfaty'

/** `/wasfaty` opens the first leaf the user's grants allow (review O9); nothing until the grants are read. */
function WasfatyHome() {
  const permissions = usePermissions()
  if (!permissions.settled) return null
  return <Navigate to={wasfatyHome(permissions)} replace />
}

/**
 * The Wasfaty area's routes (BackOffice spec 5005 D3, oms 1066). ONE entry in `app/router.tsx` mounts this layout at
 * `/wasfaty`; every leaf of the area lives HERE, so 1067–1069 add their leaves to this file and never touch the router.
 * Paths are spelled once in `@/core/wasfaty/routes`; each leaf is one feature under `features/wasfaty/<feature>`.
 *
 * ⚠️ To keep parallel slices merge-clean: add your leaf under YOUR ticket's slot comment only.
 */
export const wasfatyRoute: RouteObject = {
  path: 'wasfaty',
  children: [
    // `/wasfaty` opens the first leaf the user may open.
    { index: true, element: <WasfatyHome /> },

    // 1066 · Erx look-up by reference (`?ref=&open=`).
    {
      path: 'erxs',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/erxs/ErxLookupPage')).default }),
    },

    // 1066 · Approval look-up by reference (`?ref=&open=`), read-only drill-down.
    {
      path: 'approvals',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/approvals/ApprovalLookupPage')).default }),
    },

    // 1067 · Item block list and import.
    {
      path: 'item-blocks',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/item-blocks/ItemBlockListPage')).default }),
    },
    {
      path: 'item-block-import',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/item-block-import/ItemBlockImportPage')).default }),
    },

    // 1068 · Wasfaty stores and staff (`?code=`); the password never shows.
    {
      path: 'stores',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/stores/WasfatyStorePage')).default }),
    },
    {
      path: 'staff',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/staff/WasfatyStaffPage')).default }),
    },

    // 1069 · Wasfaty drug list (`?q=&show=&drug=&item=`); block, unblock, review.
    {
      path: 'drugs',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/drugs/WasfatyDrugListPage')).default }),
    },

    // 1071 · Wasfaty+ orders (BackOffice spec 5048): find by any number, open one. No query string — nothing personal in
    // the address.
    {
      path: 'plus-orders',
      lazy: async () => ({ Component: (await import('@/features/wasfaty/plus-orders/WpOrdersPage')).default }),
    },
  ],
}

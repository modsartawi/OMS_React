import { Navigate, type RouteObject } from 'react-router'

/**
 * The Insurance area's routes (BackOffice spec 4050; oms 922 lays them out). ONE entry in `app/router.tsx` mounts this
 * layout at `/insurance`; every leaf of the area lives HERE, so a later slice adds its leaf to this file and never
 * touches the router.
 *
 * A pathless layout (no component: react-router renders an `<Outlet>`), so the children are plain leaves. 924's static
 * leaves (`patterns/settings`, `patterns/reveals`) sit beside `patterns/:caseNumber`; react-router ranks a static
 * segment above the param, so neither is ever read as a case number (and the case screen asks for none that is not a
 * positive whole number: BackOffice 4053's route is `{number:int}`).
 *
 * ⚠️ To keep parallel slices merge-clean: add your leaf under YOUR ticket's slot comment only (the blank lines between
 * slots keep the hunks apart). Delete nothing that is not yours.
 */
export const insuranceRoute: RouteObject = {
  path: 'insurance',
  children: [
    // `/insurance` opens the first leaf.
    { index: true, element: <Navigate to="patterns" replace /> },

    // 922 · Pattern cases — the list (`?store=&from=&to=&signal=&status=&severity=&page=`), and one case's screen.
    {
      path: 'patterns',
      lazy: async () => ({ Component: (await import('@/features/insurance/patterns/PatternCasesPage')).default }),
    },
    {
      path: 'patterns/:caseNumber',
      lazy: async () => ({ Component: (await import('@/features/insurance/patterns/PatternCasePage')).default }),
    },

    // 923 · the reveal is a dialog on the case screen: no route of its own.

    // 924 · Pattern settings (`patterns/settings`, the manager's)
    {
      path: 'patterns/settings',
      lazy: async () => ({ Component: (await import('@/features/insurance/patterns/PatternSettingsPage')).default }),
    },

    // 924 · Reveal log (`patterns/reveals`, the manager's; `?from=&to=&user=&case=&page=`)
    {
      path: 'patterns/reveals',
      lazy: async () => ({ Component: (await import('@/features/insurance/patterns/RevealLogPage')).default }),
    },

    // 4567 · Tawuniya referrals (BackOffice spec 4563) — the list (`?view=&reason=&from=&to=&store=&status=&q=&page=`) and
    // one episode's case. The param is the only leaf under `referrals/`, so no static word is ever read as an episode.
    {
      path: 'referrals',
      lazy: async () => ({ Component: (await import('@/features/insurance/referrals/ReferralsListPage')).default }),
    },
    {
      path: 'referrals/:episodeNumber',
      lazy: async () => ({ Component: (await import('@/features/insurance/referrals/ReferralCasePage')).default }),
    },

    // 4569 · Bupa Care Connect (BackOffice spec 4563) — the list (`?view=&reason=&from=&to=&store=&status=&q=&page=`), the
    // manager's aging setting (`care-connect/settings`, a static leaf ranked above the param), and one order's case.
    {
      path: 'care-connect',
      lazy: async () => ({ Component: (await import('@/features/insurance/care-connect/CareConnectListPage')).default }),
    },
    {
      path: 'care-connect/settings',
      lazy: async () => ({ Component: (await import('@/features/insurance/care-connect/CareConnectSettingsPage')).default }),
    },
    {
      path: 'care-connect/:documentNo',
      lazy: async () => ({ Component: (await import('@/features/insurance/care-connect/CareConnectCasePage')).default }),
    },

    // 1012 · Insurance invoices (BackOffice spec 4649) — every NewPos insurance invoice of an approval, authorization or
    // patient (`?q=&from=&to=`). Read-only; its links open the undispense page and a referral's case.
    {
      path: 'invoices',
      lazy: async () => ({ Component: (await import('@/features/insurance/invoices/InsuranceInvoicesPage')).default }),
    },

    // 4605 · My exports (BackOffice spec 4314's rail) — the same page as `/oms/exports` and `/collection/exports`, under
    // `/insurance/` so the Insurance group stays lit for the two consoles' Export month… files. No grant: every row is
    // the caller's own and the doors are owner-scoped.
    {
      path: 'exports',
      lazy: async () => ({ Component: (await import('@/features/inquiry-export/MyExportsPage')).default }),
    },
  ],
}

import { Navigate, type RouteObject } from 'react-router'

/**
 * The field visits area's routes (BackOffice spec 4966): ONE entry in `app/router.tsx` mounts this layout at
 * `/field-visits`; every leaf of the area lives here. Oms 1061: the phone's visit. 1062 adds the desktop pages. Paths in
 * `@/core/field-visits/routes`.
 */
export const fieldVisitsRoute: RouteObject = {
  path: 'field-visits',
  children: [
    { index: true, element: <Navigate to="visit" replace /> },
    // Start a visit (oms 1061): the visitor's stores, today's planned ones first. Behind `FieldVisits:01` + Access.
    {
      path: 'visit',
      lazy: async () => ({ Component: (await import('@/features/field-visits/visit/StartVisitPage')).default }),
    },
    // One visit on the phone (oms 1061): open points, the checklist by section, staff, notes, end, the score.
    {
      path: 'visit/:visitId',
      lazy: async () => ({ Component: (await import('@/features/field-visits/visit/VisitPage')).default }),
    },
  ],
}

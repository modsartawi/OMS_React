import { Navigate, type RouteObject } from 'react-router'

/**
 * The field visits area's routes (BackOffice spec 4966): ONE entry in `app/router.tsx` mounts this layout at
 * `/field-visits`; every leaf of the area lives here. Oms 1061: the phone's visit; oms 1062: the desktop pages (plan, area, store, a visit read, the checklist). Paths in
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
    // oms 1062 · the desktop pages. The month plan (`FieldVisits:01` or `:03`): planned against done, copy, activities.
    {
      path: 'plan',
      lazy: async () => ({ Component: (await import('@/features/field-visits/desk/PlanPage')).default }),
    },
    // An area: scores by store/section/area/visitor/month, open points by age, stores not visited (`FieldVisits:03`).
    {
      path: 'area',
      lazy: async () => ({ Component: (await import('@/features/field-visits/desk/AreaPage')).default }),
    },
    // A store: its visits, scores over time, open points and the store's "done" (`FieldVisits:03`); no store = a picker.
    {
      path: 'store/:store?',
      lazy: async () => ({ Component: (await import('@/features/field-visits/desk/StorePage')).default }),
    },
    // One visit, read on a desktop (a reader of its store, or its visitor).
    {
      path: 'visits/:visitId',
      lazy: async () => ({ Component: (await import('@/features/field-visits/desk/VisitReadPage')).default }),
    },
    // The checklist master and its versions (`FieldVisitsChecklist:02`).
    {
      path: 'checklist',
      lazy: async () => ({ Component: (await import('@/features/field-visits/desk/ChecklistPage')).default }),
    },
  ],
}

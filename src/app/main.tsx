import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/core/i18n'
import '@/app/global.css'
import { router } from '@/app/router'
import { ConfirmHost } from '@/core/services/confirm'
import { dropPermissionsOnUserChange, invalidatePermissionsOnForbidden } from '@/core/permissions'
import { clearQueriesOnUserChange } from '@/core/query-cache'
import { leaveViewAsOnUserChange, rekeyQueriesOnViewAsChange, viewAsQueryKeyHashFn } from '@/core/view-as'
import { dropCopilotStartersOnUserChange } from '@/features/copilot/access'
import ToasterHost from '@/layout/ToasterHost'
import { reloadForNewBuild } from '@/app/stale-build'

const queryClient = new QueryClient({
  defaultOptions: {
    // Spec 4457 (ticket 4561): an answer asked as a viewed person is keyed apart from the previewer's own.
    queries: { refetchOnWindowFocus: false, retry: 1, queryKeyHashFn: viewAsQueryKeyHashFn },
  },
})

// The one permissions answer (oms 914): a 403 from any door refetches it, and it never outlives its user.
invalidatePermissionsOnForbidden(queryClient)
dropPermissionsOnUserChange(queryClient)

// Viewing as a named person ends with its user (spec 4457 ticket 4561) - before the cache's reset below refetches (F4;
// `clearQueriesOnUserChange` also leaves it first, so the order is belt and braces). A change of person re-keys every
// live analytics/copilot query, so the hash and the header always agree (F1).
leaveViewAsOnUserChange()
rekeyQueriesOnViewAsChange(queryClient)

// Spec 4457 story 47: no answer outlives its user. Analytics figures are cut to the reader's stores, so a change of
// user (or a sign-out) resets the whole cache, not only the permissions answer.
clearQueriesOnUserChange(queryClient)

// The copilot reader's starters are the user's own: never past their user (spec 734 review item 1, 873).
dropCopilotStartersOnUserChange(queryClient)

// A tab open across a deploy asks for chunks the new build removed: reload once onto the new build (2026-12-03).
// A route's failure lands in RouteError, which does the same; this catches the preloads vite starts outside a route.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewBuild()) event.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ToasterHost />
      {/* One app-wide confirm dialog — what lets `confirmAction()` be awaited
          from anywhere without a component in scope. */}
      <ConfirmHost />
    </QueryClientProvider>
  </StrictMode>,
)

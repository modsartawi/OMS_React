import type { QueryClient } from '@tanstack/react-query'
import { useSession } from './session'

/**
 * 🚩 Privacy (BackOffice spec 4457 story 47, ticket 4560): the app's one query cache never outlives its user. Answers
 * are the signed-in person's — analytics figures are cut to the stores they reach, with their band and refusals — so a
 * person who signs in after someone else on the same browser must never be drawn the first person's answers. A change
 * of user (another user, or signed out) resets every query: no data, and the queries on screen ask again under the new
 * cookie. Returns the unsubscribe.
 *
 * The one step kept is the page's first user (no user -> the user, `Auth/Me` landing on a cold load): every answer in
 * the cache then was asked with the same cookie `Auth/Me` just answered for. `dropPermissionsOnUserChange` still drops a
 * failed permissions answer on that step (the 401 of a signed-out page).
 */
export function clearQueriesOnUserChange(client: QueryClient): () => void {
  return useSession.subscribe((now, before) => {
    if (now.userId === before.userId || before.userId === null) return
    void client.resetQueries()
  })
}

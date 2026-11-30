import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { useSession } from '@/core/session'

/**
 * View as a named person (BackOffice spec 4457 stories 23-25 and 40, ticket 4561; server 4558). A curator opens a
 * board, report or the copilot as someone else, to see what that person is shown: their band, their figures, their
 * refusals. It is a preview, read only.
 *
 * In `@/core/` because three places read it: the request door (`@/core/api` adds the header), the boards (nothing that
 * writes is offered) and the copilot (its conversation restarts on every change of person).
 *
 * - **The wire:** while viewing as, every `Analytics/*` and `Copilot/*` call carries `X-Analytics-View-As: <user id>`.
 *   The server answers the readable doors as the person and refuses every other one (`ANALYTICS-443`, read only), so a
 *   control this screen forgets to hide still cannot write. 🚩 Never on `CommandCenter/*`: 4558 left the Command Center
 *   out of view-as and its doors refuse the header; its pages leave view-as instead (`PageFrame`).
 * - **The cache:** an analytics answer asked as the person is hers alone. The app's query hash carries the person
 *   (`viewAsQueryKeyHashFn`), so the same panel asked as the curator and as the person are two entries: neither is ever
 *   drawn for the other, and leaving view-as finds the curator's own answers where they were.
 *   A change of person re-keys every live analytics/copilot query (`rekeyQueriesOnViewAsChange`), so a panel that
 *   does not re-render still asks as the person its key names.
 * - **Memory only:** a reload, a sign-out or another user ends it (`leaveViewAsOnUserChange`).
 */

export const VIEW_AS_HEADER = 'X-Analytics-View-As'

/** The person viewed: the Ua user id the header carries, and the words the bar shows. */
export interface ViewAsPerson {
  id: string
  name: string
  employeeId?: string
}

interface ViewAsState {
  person: ViewAsPerson | null
  enter: (person: ViewAsPerson) => void
  leave: () => void
}

export const useViewAs = create<ViewAsState>((set) => ({
  person: null,
  enter: (person) => set({ person }),
  leave: () => set({ person: null }),
}))

/**
 * The person viewed, for a component. Its own subscription rather than the store's hook, whose static render reads the
 * store's first state: this app never renders on a server, so a static render (the tests') reads it as the client does.
 */
export function useViewedPerson(): ViewAsPerson | null {
  const read = () => useViewAs.getState().person
  return useSyncExternalStore(useViewAs.subscribe, read, read)
}

/** The doors that answer as the person: the analytics and copilot families. The Command Center is not one of them. */
const VIEWED_DOORS = /^(Analytics|Copilot)\//i

/** The header a call to `path` carries while viewing as `person`; none for any other door, or when not viewing. */
export function viewAsHeaders(path: string, person: ViewAsPerson | null): Record<string, string> {
  return person && VIEWED_DOORS.test(path.replace(/^\//, '')) ? { [VIEW_AS_HEADER]: person.id } : {}
}

/**
 * Query roots whose answers are the person's: the analytics and copilot families, the same doors that carry the header
 * (`VIEWED_DOORS`). Every other root (the session's own, the Command Center, orders, ...) is nobody's but the reader's.
 */
const VIEWED_ROOTS = new Set(['analytics', 'copilot'])

/**
 * The app's query hash (`app/main.tsx`): as TanStack's, with the person viewed appended while viewing as. Every other
 * hash is TanStack's own, unchanged, so nothing about the cache moves for anyone not previewing.
 */
export function viewAsQueryKeyHashFn(queryKey: QueryKey): string {
  const person = useViewAs.getState().person
  const plain = hashKey(queryKey)
  if (!person || !VIEWED_ROOTS.has(String(queryKey[0]))) return plain
  return `${plain}#view-as:${person.id}`
}

/**
 * The hash and the header agree for every live query (4561 review F1, F6): the header is read at send time, the hash
 * when an observer's options are set, and a memo'd panel that does not re-render keeps the hash it was built with, so
 * its next refetch would store the person's answer under the curator's key. On every change of person each live
 * analytics/copilot observer is re-keyed here: it moves to the entry for the person now viewed (asked as them when it
 * holds nothing yet) whether or not its component re-renders. Returns the unsubscribe.
 */
export function rekeyQueriesOnViewAsChange(client: QueryClient): () => void {
  return useViewAs.subscribe((now, before) => {
    if ((now.person?.id ?? null) === (before.person?.id ?? null)) return
    for (const query of client.getQueryCache().getAll()) {
      if (!VIEWED_ROOTS.has(String(query.queryKey[0]))) continue
      // A copy: an observer that moves leaves this query's list.
      for (const observer of [...query.observers]) observer.setOptions({ ...observer.options, queryHash: undefined })
    }
  })
}

/** The grants an actor holds while viewing as: the view grant only (a runner). The server refuses every write anyway. */
export function viewingActor<A extends { canAuthor: boolean; canCurate: boolean }>(actor: A, person: ViewAsPerson | null): A {
  return person ? { ...actor, canAuthor: false, canCurate: false } : actor
}

/**
 * The pages view-as lives on (4561 review F2): a board, a report and the copilot page, the three that carry the bar,
 * offer the picker and hide every write. Any other page (a view, the editor, home, the library, the catalog, a report's
 * runs, the Command Center, the rest of the app) shows no bar and offers pin, history, tier and save, so it is never
 * shown as anyone else: arriving there ends view-as (`leaveViewAsOffItsPages`, run by the app shell on every navigation).
 */
const VIEW_AS_PAGES = [/^\/analytics\/board\/[^/]+\/?$/, /^\/analytics\/report\/[^/]+\/?$/, /^\/copilot\/?$/]

export function keepsViewAs(pathname: string): boolean {
  return VIEW_AS_PAGES.some((page) => page.test(pathname))
}

/** Ends view-as on arriving at a page it does not live on (`AppShell`, on every change of path). */
export function leaveViewAsOffItsPages(pathname: string): void {
  if (!keepsViewAs(pathname) && useViewAs.getState().person) useViewAs.getState().leave()
}

/** 🚩 Privacy: a change of user (or a sign-out) ends view-as. Returns the unsubscribe. */
export function leaveViewAsOnUserChange(): () => void {
  return useSession.subscribe((now, before) => {
    if (now.userId !== before.userId) useViewAs.getState().leave()
  })
}

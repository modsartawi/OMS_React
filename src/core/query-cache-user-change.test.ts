/**
 * Spec 4457 story 47 (ticket 4560): the one query cache never outlives its user. Analytics answers are cut to the
 * signed-in reader's stores, so a person who signs in after someone else on the same browser must not be drawn the
 * first person's figures, band or refusals from the cache. Until 4560 only the permissions answer was dropped.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { PERMISSIONS_KEY } from './permissions'
import { clearQueriesOnUserChange } from './query-cache'
import { useSession } from './session'
import { leaveViewAsOnUserChange, useViewAs, viewAsQueryKeyHashFn } from './view-as'

const BOARD_PANEL = ['analytics', 'query', { itemId: 'B1', revision: 2, panelId: 'p1', values: {} }]
const figures = { rows: [{ store: 'S001', sales: 1200 }], band: { en: 'Showing your 2 stores', ar: 'عرض فروعك (2)' } }
const permissions = { screens: ['Analytics:03'], extras: {}, version: 'v1' }

function setup() {
  const client = new QueryClient()
  const stop = clearQueriesOnUserChange(client)
  return { client, stop }
}

afterEach(() => {
  useViewAs.getState().leave()
  useSession.getState().clear()
})

describe('clearQueriesOnUserChange', () => {
  it('query cache cleared on a change of user', () => {
    const { client, stop } = setup()
    useSession.getState().setSession({ userId: 'alice' })
    client.setQueryData(BOARD_PANEL, figures)
    client.setQueryData(PERMISSIONS_KEY, permissions)

    useSession.getState().setSession({ userId: 'bob' })

    expect(client.getQueryData(BOARD_PANEL)).toBeUndefined()
    expect(client.getQueryData(PERMISSIONS_KEY)).toBeUndefined()
    stop()
  })

  it('cleared on sign-out too (the user -> no user)', () => {
    const { client, stop } = setup()
    useSession.getState().setSession({ userId: 'alice' })
    client.setQueryData(BOARD_PANEL, figures)

    useSession.getState().clear()

    expect(client.getQueryData(BOARD_PANEL)).toBeUndefined()
    stop()
  })

  it('kept when Auth/Me lands on a cold load (no user -> the user): those answers were asked with the same cookie', () => {
    const { client, stop } = setup()
    client.setQueryData(PERMISSIONS_KEY, permissions)

    useSession.getState().setSession({ userId: 'alice' })

    expect(client.getQueryData(PERMISSIONS_KEY)).toEqual(permissions)
    stop()
  })

  it('kept when the same user is set again', () => {
    const { client, stop } = setup()
    useSession.getState().setSession({ userId: 'alice' })
    client.setQueryData(BOARD_PANEL, figures)

    useSession.getState().setSession({ userId: 'alice' })

    expect(client.getQueryData(BOARD_PANEL)).toEqual(figures)
    stop()
  })
})

describe('view-as and the change of user (spec 4457, 4561 review F4)', () => {
  it("the reset's refetch never carries the previous user's viewed person", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { queryKeyHashFn: viewAsQueryKeyHashFn, retry: false } } })
    // Subscribed in the app's order (`app/main.tsx`): the cache's reset first, view-as's own leave after it.
    const stop = clearQueriesOnUserChange(client)
    const stopViewAs = leaveViewAsOnUserChange()
    useSession.getState().setSession({ userId: 'alice' })
    useViewAs.getState().enter({ id: 'u-fatima', name: 'Fatima' })
    const sentAs: (string | null)[] = []
    const panel = new QueryObserver(client, {
      queryKey: BOARD_PANEL,
      queryFn: async () => {
        sentAs.push(useViewAs.getState().person?.id ?? null)
        return figures
      },
    })
    const unwatch = panel.subscribe(() => {})
    await vi.waitFor(() => expect(sentAs).toEqual(['u-fatima']))

    useSession.getState().setSession({ userId: 'bob' })
    await vi.waitFor(() => expect(sentAs.length).toBeGreaterThan(1))

    // Bob's cookie with Alice's preview header would ask as Fatima under Bob: every ask after the change is Bob's own.
    expect(sentAs.slice(1)).not.toContain('u-fatima')
    unwatch()
    stopViewAs()
    stop()
  })
})

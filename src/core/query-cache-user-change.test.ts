/**
 * Spec 4457 story 47 (ticket 4560): the one query cache never outlives its user. Analytics answers are cut to the
 * signed-in reader's stores, so a person who signs in after someone else on the same browser must not be drawn the
 * first person's figures, band or refusals from the cache. Until 4560 only the permissions answer was dropped.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { PERMISSIONS_KEY } from './permissions'
import { clearQueriesOnUserChange } from './query-cache'
import { useSession } from './session'

const BOARD_PANEL = ['analytics', 'query', { itemId: 'B1', revision: 2, panelId: 'p1', values: {} }]
const figures = { rows: [{ store: 'S001', sales: 1200 }], band: { en: 'Showing your 2 stores', ar: 'عرض فروعك (2)' } }
const permissions = { screens: ['Analytics:03'], extras: {}, version: 'v1' }

function setup() {
  const client = new QueryClient()
  const stop = clearQueriesOnUserChange(client)
  return { client, stop }
}

afterEach(() => useSession.getState().clear())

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

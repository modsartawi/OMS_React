/**
 * Ticket 1013 (BackOffice spec 4695) — the search and the console are lazy leaves of the POS area's one route file, at
 * `/pos/transactions` and `/pos/transactions/:transactionId`; a row opens the console at its own address.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { posRoute } from '@/app/pos-routes'
import { consolePath } from './paths'

const routes: RouteObject[] = [{ path: '/', children: [posRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('the leaves', () => {
  it('the search answers at /pos/transactions, the console at /pos/transactions/:transactionId, both lazily', () => {
    expect(leaf('/pos/transactions')?.route.path).toBe('transactions')
    expect(leaf('/pos/transactions/01JEXAMPLE0000000000000000')?.params.transactionId).toBe('01JEXAMPLE0000000000000000')
    for (const path of ['transactions', 'transactions/:transactionId']) expect(typeof posRoute.children?.find((r) => r.path === path)?.lazy).toBe('function')
  })

  it('a row opens its console, the id escaped and read back whole', () => {
    expect(consolePath('01JEXAMPLE0000000000000000')).toBe('/pos/transactions/01JEXAMPLE0000000000000000')
    expect(leaf(consolePath('a/b'))?.params.transactionId).toBe('a/b')
  })
})

/**
 * oms 1051 (BackOffice spec 4802): the dead-stock pages answer under `/demand-planning/dead-stock`, each its own lazy
 * leaf, at the addresses core hands to the pages that link here.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { demandPlanningRoute } from '@/app/demand-planning-routes'
import { DEAD_STOCK_PATH, DEAD_STOCK_RETURNS_PATH, TRANSFER_PROPOSALS_PATH } from '@/core/demand-planning-routes'

const routes: RouteObject[] = [{ path: '/', children: [demandPlanningRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('dead stock routes', () => {
  it.each([
    [DEAD_STOCK_PATH, 'dead-stock'],
    [`${DEAD_STOCK_PATH}?store=1204&route=leave`, 'dead-stock'],
    [DEAD_STOCK_RETURNS_PATH, 'dead-stock/returns'],
    [`${DEAD_STOCK_RETURNS_PATH}?return=01RET`, 'dead-stock/returns'],
  ])('%s opens its page', (url, path) => {
    const hit = leaf(url.split('?')[0])
    expect(hit?.route.path).toBe(path)
    expect(typeof hit?.route.lazy).toBe('function')
  })

  it('the transfer proposals keep their own address', () => {
    expect(leaf(TRANSFER_PROPOSALS_PATH)?.route.path).toBe('transfers/proposals')
  })
})

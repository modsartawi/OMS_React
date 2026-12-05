/**
 * oms 1051 (BackOffice spec 4802): the dead-stock pages answer under `/demand-planning/dead-stock`, each its own lazy
 * leaf, at the addresses core hands to the pages that link here.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { demandPlanningRoute } from '@/app/demand-planning-routes'
import {
  DEAD_STOCK_FIGURES_PATH,
  DEAD_STOCK_PATH,
  DEAD_STOCK_RETURNS_PATH,
  DEAD_STOCK_SELLS_NOWHERE_PATH,
  TRANSFER_PROPOSALS_PATH,
  deadStockFiguresHref,
  deadStockSellsNowhereHref,
} from '@/core/demand-planning-routes'
import { patched } from './params'

const routes: RouteObject[] = [{ path: '/', children: [demandPlanningRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('dead stock routes', () => {
  it.each([
    [DEAD_STOCK_PATH, 'dead-stock'],
    [`${DEAD_STOCK_PATH}?store=1204&route=leave`, 'dead-stock'],
    [DEAD_STOCK_RETURNS_PATH, 'dead-stock/returns'],
    [`${DEAD_STOCK_RETURNS_PATH}?return=01RET`, 'dead-stock/returns'],
    // oms 1052
    [DEAD_STOCK_FIGURES_PATH, 'dead-stock/figures'],
    [DEAD_STOCK_SELLS_NOWHERE_PATH, 'dead-stock/sells-nowhere'],
  ])('%s opens its page', (url, path) => {
    const hit = leaf(url.split('?')[0])
    expect(hit?.route.path).toBe(path)
    expect(typeof hit?.route.lazy).toBe('function')
  })

  it('oms 1052: the figures open on the chain, a region or a store; the items that sell nowhere on a manager, a category or a mark', () => {
    expect(deadStockFiguresHref()).toBe('/demand-planning/dead-stock/figures')
    expect(deadStockFiguresHref({ by: 'region', key: 'Center' })).toBe('/demand-planning/dead-stock/figures?by=region&key=Center')
    expect(deadStockFiguresHref({ by: 'store', key: '1204', region: 'Center' })).toBe('/demand-planning/dead-stock/figures?by=store&key=1204&region=Center')
    // The stores with no region: a region with an empty key, kept in the address.
    expect(deadStockFiguresHref({ by: 'region', key: '' })).toBe('/demand-planning/dead-stock/figures?by=region&key=')
    expect(deadStockFiguresHref({ by: 'store', key: '' })).toBe('/demand-planning/dead-stock/figures?by=store')
    expect(deadStockSellsNowhereHref()).toBe('/demand-planning/dead-stock/sells-nowhere')
    // The category profile's link: every manager's, narrowed to the profile's own category keys.
    expect(deadStockSellsNowhereHref({ manager: 'all', topCategory: 'Skin Care', classB: 'Face & Body' })).toBe(
      '/demand-planning/dead-stock/sells-nowhere?manager=all&topCategory=Skin+Care&classB=Face+%26+Body',
    )
    expect(deadStockSellsNowhereHref({ manager: 'none', mark: 'unmarked' })).toBe('/demand-planning/dead-stock/sells-nowhere?manager=none&mark=unmarked')
  })

  it('a page patches its own address: a value sets its key, an empty one removes it, the rest stays', () => {
    const next = patched(new URLSearchParams('tab=open&store=1204&page=3'), { store: '', page: '', region: 'West' })
    expect(next.toString()).toBe('tab=open&region=West')
    expect(patched(new URLSearchParams(''), { return: 'RET 1' }).toString()).toBe('return=RET+1')
  })

  it('the transfer proposals keep their own address', () => {
    expect(leaf(TRANSFER_PROPOSALS_PATH)?.route.path).toBe('transfers/proposals')
  })
})

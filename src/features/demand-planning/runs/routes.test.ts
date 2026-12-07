/**
 * oms 1029 (BackOffice spec 4715): the demand planning area's routes live in one file. Today is its first page, and every
 * address the area had before keeps opening its page.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { demandPlanningRoute } from '@/app/demand-planning-routes'

const routes: RouteObject[] = [{ path: '/', children: [demandPlanningRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('demand planning routes', () => {
  it.each([
    ['/demand-planning/runs', 'runs'],
    ['/demand-planning/runs/01RUN/order', 'runs/:runId/order'],
    ['/demand-planning/runs/01RUN/release', 'runs/:runId/release'],
    ['/demand-planning/unmet', 'unmet'],
    ['/demand-planning/comparison', 'comparison'],
    ['/demand-planning/suppliers', 'suppliers'],
    ['/demand-planning/inbound', 'inbound'],
    ['/demand-planning/shortages', 'shortages'],
    ['/demand-planning/projection', 'projection'],
  ])('the old address %s still opens its page', (url, path) => {
    const hit = leaf(url)
    expect(hit?.route.path).toBe(path)
    expect(typeof hit?.route.lazy).toBe('function')
  })

  it('Today answers at /demand-planning/today, and the bare area opens it', () => {
    expect(leaf('/demand-planning/today')?.route.path).toBe('today')
    expect(typeof leaf('/demand-planning/today')?.route.lazy).toBe('function')
    expect(leaf('/demand-planning')?.route.index).toBe(true)
  })

  it('the test bench answers at /demand-planning/bench (oms 1049)', () => {
    expect(leaf('/demand-planning/bench')?.route.path).toBe('bench')
    expect(typeof leaf('/demand-planning/bench')?.route.lazy).toBe('function')
  })

  it('Why this quantity answers at /demand-planning/why (oms 1030)', () => {
    expect(leaf('/demand-planning/why')?.route.path).toBe('why')
    expect(typeof leaf('/demand-planning/why')?.route.lazy).toBe('function')
  })

  it.each(['item-lists', 'cover'])('the masters page %s answers under /demand-planning (oms 1032)', (path) => {
    expect(leaf(`/demand-planning/${path}`)?.route.path).toBe(path)
    expect(typeof leaf(`/demand-planning/${path}`)?.route.lazy).toBe('function')
  })

  it('Blocks and uplifts answers at /demand-planning/blocks (oms 1031)', () => {
    expect(leaf('/demand-planning/blocks')?.route.path).toBe('blocks')
    expect(typeof leaf('/demand-planning/blocks')?.route.lazy).toBe('function')
  })

  it('Change requests answer at /demand-planning/changes, one request at /demand-planning/changes/:requestId (oms 1033)', () => {
    expect(leaf('/demand-planning/changes')?.route.path).toBe('changes')
    expect(typeof leaf('/demand-planning/changes')?.route.lazy).toBe('function')
    const one = leaf('/demand-planning/changes/01JREQ')
    expect(one?.route.path).toBe('changes/:requestId')
    expect(one?.params.requestId).toBe('01JREQ')
    expect(typeof one?.route.lazy).toBe('function')
  })

  it('a run id is read back whole', () => {
    expect(leaf('/demand-planning/runs/01JABC/order')?.params.runId).toBe('01JABC')
  })
})

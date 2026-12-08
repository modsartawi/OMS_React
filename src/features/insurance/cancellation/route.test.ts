/**
 * oms 1060 — the cancellation pages are lazy leaves of the Insurance area's one route file, at `/insurance/cancellation/*`;
 * the links keep the page language.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { insuranceRoute } from '@/app/insurance-routes'
import { icFiguresHref, icNewHref, icReasonsHref, icRequestHref, icStoreHref, icTeamHref } from './paths'

const routes: RouteObject[] = [{ path: '/', children: [insuranceRoute] }]
const leaf = (url: string) => matchRoutes(routes, url.split('?')[0])?.at(-1)?.route

describe('the leaves', () => {
  it.each([
    [icStoreHref(), 'cancellation'],
    [icNewHref(), 'cancellation/new'],
    [icTeamHref(), 'cancellation/team'],
    [icFiguresHref(), 'cancellation/figures'],
    [icReasonsHref(), 'cancellation/reasons'],
    [icRequestHref('R/1'), 'cancellation/requests/:requestId'],
  ])('%s answers at %s, lazily', (url, path) => {
    const route = leaf(url)
    expect(route?.path).toBe(path)
    expect(typeof route?.lazy).toBe('function')
  })

  it('a link keeps Arabic in the address; English is the default and left out', () => {
    expect(icRequestHref('R/1', 'ar')).toBe('/insurance/cancellation/requests/R%2F1?lang=ar')
    expect(icStoreHref('en')).toBe('/insurance/cancellation')
    expect(icTeamHref('ar')).toBe('/insurance/cancellation/team?lang=ar')
  })
})

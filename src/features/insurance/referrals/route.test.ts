/**
 * Ticket 4567 (BackOffice spec 4563) — the Tawuniya console's two addresses: the list and one episode's case, both under
 * the Insurance area's one route file. `:episodeNumber` never swallows a static leaf of the area, a case asks the door
 * only for an episode number it can name, and an invoice links to the document family page.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { insuranceRoute } from '@/app/insurance-routes'
import { episodeNumberOf, invoiceFamilyPath, REFERRALS_PATH, referralCasePath } from './paths'

const routes: RouteObject[] = [{ path: '/', children: [insuranceRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('the two leaves', () => {
  it('the list at /insurance/referrals', () => {
    expect(REFERRALS_PATH).toBe('/insurance/referrals')
    expect(leaf(REFERRALS_PATH)?.route.path).toBe('referrals')
  })

  it('one episode at /insurance/referrals/:episodeNumber', () => {
    expect(referralCasePath('REF-292')).toBe('/insurance/referrals/REF-292')
    const m = leaf(referralCasePath('REF-292'))
    expect(m?.route.path).toBe('referrals/:episodeNumber')
    expect(m?.params.episodeNumber).toBe('REF-292')
  })

  it('each leaf is lazy: the console is not in the main bundle', () => {
    for (const path of ['referrals', 'referrals/:episodeNumber']) {
      const route = insuranceRoute.children?.find((r) => r.path === path)
      expect([path, typeof route?.lazy]).toEqual([path, 'function'])
    }
  })
})

describe(':episodeNumber never collides with a static leaf', () => {
  it('every static leaf of the area still answers as itself', () => {
    const statics = (insuranceRoute.children ?? []).map((r) => r.path).filter((p): p is string => !!p && !p.includes(':'))
    expect(statics).toContain('referrals')
    for (const path of statics) expect([path, leaf(`/insurance/${path}`)?.route.path]).toEqual([path, path])
  })

  it('the param is the only leaf under referrals/, so no static word is ever read as an episode', () => {
    const under = (insuranceRoute.children ?? []).map((r) => r.path ?? '').filter((p) => p.startsWith('referrals/'))
    expect(under).toEqual(['referrals/:episodeNumber'])
  })

  it('the neighbouring consoles keep their own params', () => {
    expect(leaf('/insurance/care-connect/settings')?.route.path).toBe('care-connect/settings')
    expect(leaf('/insurance/care-connect/1006358459')?.route.path).toBe('care-connect/:documentNo')
    expect(leaf('/insurance/patterns/settings')?.route.path).toBe('patterns/settings')
    expect(leaf('/insurance/patterns/12')?.route.path).toBe('patterns/:caseNumber')
  })

  it('a deeper address under a case is not a case', () => {
    expect(leaf('/insurance/referrals/REF-292/extra')?.route.path).not.toBe('referrals/:episodeNumber')
  })
})

describe('the episode number an address names', () => {
  it('is kept trimmed', () => {
    expect(episodeNumberOf(' REF-292 ')).toBe('REF-292')
    expect(episodeNumberOf('SAMPLE-EP-000184')).toBe('SAMPLE-EP-000184')
  })

  it('is null when blank or not an episode number, so the door is never asked', () => {
    for (const bad of [undefined, '', '   ', 'REF/292', '../x', 'a b', 'R'.repeat(51)]) expect([bad, episodeNumberOf(bad)]).toEqual([bad, null])
  })

  it('is escaped in a case link', () => {
    expect(referralCasePath('A#1')).toBe('/insurance/referrals/A%231')
  })
})

describe('an invoice links to the document family page', () => {
  it('the document page’s family section', () => {
    expect(invoiceFamilyPath('P077-0412-88231')).toBe('/oms/document/P077-0412-88231#doc-family')
    expect(invoiceFamilyPath('A B')).toBe('/oms/document/A%20B#doc-family')
  })
})

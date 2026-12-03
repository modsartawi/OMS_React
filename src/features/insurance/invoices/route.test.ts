/**
 * Ticket 1012 (BackOffice spec 4649) — the Insurance invoices screen is a lazy leaf of the Insurance area's one route file,
 * at `/insurance/invoices`, and its finish links open the two pages that exist for them.
 */
import { matchRoutes, type RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { insuranceRoute } from '@/app/insurance-routes'
import { referralCasePath, undispensePath } from './link'

const routes: RouteObject[] = [{ path: '/', children: [insuranceRoute] }]
const leaf = (url: string) => matchRoutes(routes, url)?.at(-1)

describe('the leaf', () => {
  it('answers at /insurance/invoices, lazily', () => {
    expect(leaf('/insurance/invoices')?.route.path).toBe('invoices')
    expect(typeof insuranceRoute.children?.find((r) => r.path === 'invoices')?.lazy).toBe('function')
  })

  it('a referral link opens the referrals console’s case leaf', () => {
    expect(leaf(referralCasePath('REF-292'))?.route.path).toBe('referrals/:episodeNumber')
    expect(undispensePath('AUTH-7')).toBe('/nphies/undispense?authId=AUTH-7')
  })
})

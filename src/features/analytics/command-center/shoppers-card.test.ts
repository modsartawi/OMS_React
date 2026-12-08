/**
 * oms 1059 (BackOffice spec 4952, ticket 4958): the category profile's "Buyers by group" card — the category's member
 * buyers by frequency and promotion group beside the chain's, from the profile's `shoppers` block
 * (`CommandCenterCategoryProfile.Shoppers`, a `ShopperCategoryMix`). Absent from the wire while `Analytics:Shoppers` is
 * off, and the card is then not drawn.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { CATEGORY_PROFILE_PATTERN } from '@/core/command-center-routes'
import type { CcCategoryProfile } from '@/core/models/command-center'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import { categoryMixFixture } from '@/core/shoppers/__fixtures__/shoppers'
import { stripIsolates } from '@/core/util/bidi'
import CategoryProfilePage from './CategoryProfilePage'
import type { CategoryProfileRequest } from './category-profile'
import { categoryProfileQuery } from './category-profile-api'
import { categoryFixture } from './__fixtures__/category'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer: PermissionsAnswer = {
  screens: ['Analytics:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
}

const draw = (profile: CcCategoryProfile, lang: 'en' | 'ar' = 'en') => {
  const request: CategoryProfileRequest = { level: 'top', code: 'Skin care', scope: { kind: 'chain' }, lang }
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer)
  client.setQueryData(categoryProfileQuery(request).queryKey, profile)
  return stripIsolates(
    renderToStaticMarkup(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          MemoryRouter,
          { initialEntries: [`/analytics/command-center/category/top/Skin%20care?lang=${lang}`] },
          createElement(Routes, null, createElement(Route, { path: CATEGORY_PROFILE_PATTERN, element: createElement(CategoryProfilePage) })),
        ),
      ),
    ),
  )
}

/** The profile as the server sends it with the switch on: the `shoppers` section before "not available yet". */
const withShoppers = (shoppers = categoryMixFixture()): CcCategoryProfile => {
  const profile = categoryFixture()
  return { ...profile, sections: [...profile.sections.filter((s) => s !== 'not-available'), 'shoppers', 'not-available'], shoppers }
}

const cardOf = (html: string): string => {
  const start = html.indexOf('data-cc-profile-section="shoppers"')
  expect(start).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-profile-section=', start + 10)
  return html.slice(start, next === -1 ? undefined : next)
}

const rowsOf = (html: string, table: string): Record<string, string> => {
  const start = html.indexOf(`data-shoppers-mix="${table}"`)
  expect(start, table).toBeGreaterThan(-1)
  const part = html.slice(start, html.indexOf('</table>', start))
  return Object.fromEntries(
    [...part.matchAll(/<tr[^>]*data-shoppers-row="([^"]+)"[^>]*>(.*?)<\/tr>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')]),
  )
}

describe("the category profile's Buyers by group card", () => {
  it('is absent when the route does not return it', () => {
    // The switch off: no block and no section.
    expect(draw(categoryFixture())).not.toContain('data-cc-profile-section="shoppers"')
    // Even a section named without its block draws nothing.
    const named = { ...withShoppers(), shoppers: undefined }
    expect(draw(named)).not.toContain('data-cc-profile-section="shoppers"')
  })

  it("shows the category's buyers by group beside the chain's, each with its total", () => {
    const card = cardOf(draw(withShoppers()))
    expect(card).toContain('Buyers by group')
    const frequency = rowsOf(card, 'frequency')
    expect(Object.keys(frequency)).toEqual(['one_time', 'occasional', 'repeat', 'regular', 'total'])
    // The server's names; here 310 buyers and SAR 50,000, the chain 600 members.
    expect(frequency.one_time).toBe('|Once only|310|SAR 50,000|600|')
    // The totals: the category's 900 buyers (310 + 290 + 220 + 80) beside the chain's 1,500.
    expect(frequency.total).toBe('|Total|900|SAR 300,000|1,500|')
    // The server's own definitions: the card counts chain-wide whatever the filter.
    expect(card).toContain('Counted over the whole chain (server words).')
  })

  it('"fewer than 20" is words; a withheld group shows nothing', () => {
    const promotion = rowsOf(cardOf(draw(withShoppers())), 'promotion')
    expect(promotion.only).toContain('Fewer than 20')
    expect(promotion.mostly.replace('Mostly on promotion', '')).not.toMatch(/\d/)
  })

  it('a refused, unbuilt or failed reading says why and shows no figure; a category with no member buyers says so', () => {
    const refused = cardOf(draw(withShoppers(categoryMixFixture({ available: false, reason: 'refused' }))))
    expect(refused).toContain('which your access does not cover')
    expect(refused).not.toContain('data-shoppers-mix')
    const notFound = cardOf(draw(withShoppers(categoryMixFixture({ found: false }))))
    expect(notFound).toContain('No member bought in this category in the window.')
    expect(notFound).not.toContain('data-shoppers-mix')
  })

  it('in Arabic: the card title and the server names in Arabic', () => {
    const card = cardOf(draw(withShoppers(), 'ar'))
    expect(card).toContain('المشترون حسب المجموعة')
    expect(card).toContain('مرة فقط')
    expect(card).toContain('أقل من 20')
    expect(card).not.toContain('Once only')
  })
})

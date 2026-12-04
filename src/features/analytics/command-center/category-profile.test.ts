/**
 * oms 949 (BackOffice spec 4165): the category profile — opened at two depths, narrowed to the chain, a region or one
 * pharmacy, its sections in the server's order, and its workbook. 1014: the answer is the shipped server's typed shape
 * (`__fixtures__/category.ts`, from BO 4178's `CommandCenterCategoryProfile`), seeded in the query cache (static render)
 * or handed back by the stubbed `@/core/api`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { formatRange, fsi } from '@/core/util/bidi'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { CcCategoryProfile } from '@/core/models/command-center'
import CategoryProfilePage from './CategoryProfilePage'
import { CATEGORY_PROFILE_PATTERN, withPeriod, withScope } from '@/core/command-center-routes'
import { categoryRequestOf, type CategoryProfileRequest } from './category-profile'
import { categoryProfileApi, categoryProfileQuery } from './category-profile-api'
import { categoryFixture } from './__fixtures__/category'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), blob: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens = ['Analytics:03']): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

/** The page at `url`, its route matched as the router matches it, with the answers seeded for the requests named. */
const drawPage = (url: string, answers: [CategoryProfileRequest, CcCategoryProfile][]) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer())
  for (const [request, profile] of answers) client.setQueryData(categoryProfileQuery(request).queryKey, profile)
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: [url] },
        createElement(Routes, null, createElement(Route, { path: CATEGORY_PROFILE_PATTERN, element: createElement(CategoryProfilePage) })),
      ),
    ),
  )
}

const top: CategoryProfileRequest = { level: 'top', code: 'Skin care', scope: { kind: 'chain' }, lang: 'en' }
const second: CategoryProfileRequest = { level: 'second', code: 'Skin care', classB: 'Face care', scope: { kind: 'chain' }, lang: 'en' }
const TOP_URL = '/analytics/command-center/category/top/Skin%20care'

describe('the category profile', () => {
  it('a second-level category opens the same page one level down', async () => {
    // The route names the depth and the top-level category; the query names the second level, the narrowing and the language.
    expect(CATEGORY_PROFILE_PATTERN).toBe('/analytics/command-center/category/:level/:code')
    expect(categoryRequestOf({ level: 'second', code: 'Skin care' }, new URLSearchParams('classB=Face+care&lang=ar'))).toEqual({ ...second, lang: 'ar' })
    // A level that is not one of the two is the top, and the top names no second level.
    expect(categoryRequestOf({ level: 'third', code: 'Skin care' }, new URLSearchParams('classB=Face+care'))).toEqual(top)

    // The top-level page lists its second-level categories, each a link to the same page one level down.
    const html = drawPage(TOP_URL, [[top, categoryFixture()]])
    expect(html).toContain('data-cc-category-level="top"')
    expect(html).toContain('Skin care')
    const children = sectionOf(html, 'second-level')
    expect(children).toContain('href="/analytics/command-center/category/second/Skin%20care?classB=Face+care&amp;lang=en"')
    expect(children).toContain('href="/analytics/command-center/category/second/Skin%20care?classB=Sun+care&amp;lang=en"')

    // Followed, the same page asks for the second level by its name and names its top-level category above it.
    api.get.mockResolvedValueOnce(categoryFixture({ level: 'second' }))
    await categoryProfileQuery(second).queryFn()
    expect(api.get).toHaveBeenCalledWith('CommandCenter/Category', { level: 'second', category: 'Skin care', classB: 'Face care' })
    const down = drawPage('/analytics/command-center/category/second/Skin%20care?classB=Face+care&lang=en', [[second, categoryFixture({ level: 'second' })]])
    expect(down).toContain('data-cc-category-level="second"')
    expect(down).toContain('Face care')
    expect(down).toContain('href="/analytics/command-center/category/top/Skin%20care?lang=en"')
    // A second-level profile lists no further level.
    expect(down).not.toContain('data-cc-profile-section="second-level"')
  })

  it('the filter narrows every section together', async () => {
    expect(withScope(new URLSearchParams('lang=ar&period=ytd'), { kind: 'region', region: 'West' }).toString()).toBe('lang=ar&period=ytd&scope=region&region=West')
    expect(withScope(new URLSearchParams('scope=store&store=P166&lang=en'), { kind: 'chain' }).toString()).toBe('lang=en')

    // The page asks once for the narrowing (`region` or `store`), and every section comes from that one answer.
    const region: CategoryProfileRequest = { ...top, scope: { kind: 'region', region: 'West' } }
    const store: CategoryProfileRequest = { ...top, scope: { kind: 'store', storeCode: 'P166' } }
    api.get.mockClear()
    api.get.mockResolvedValue(categoryFixture())
    await categoryProfileQuery(region).queryFn()
    await categoryProfileQuery(store).queryFn()
    expect(api.get.mock.calls).toEqual([
      ['CommandCenter/Category', { level: 'top', category: 'Skin care', region: 'West' }],
      ['CommandCenter/Category', { level: 'top', category: 'Skin care', store: 'P166' }],
    ])

    const html = drawPage(`${TOP_URL}?scope=region&region=West`, [
      [top, categoryFixture()],
      [region, categoryFixture({ scope: region.scope })],
    ])
    // Sales and share, product health and promotion all carry the region's figures, none the chain's.
    expect(sectionOf(html, 'sales')).toContain('1,100,000')
    expect(sectionOf(html, 'product-health')).toContain('1,900,000')
    expect(sectionOf(html, 'promotion')).toContain('27.0%')
    for (const chainFigure of ['4,200,000', '7,600,000', '25.0%']) expect(html).not.toContain(chainFigure)
    // The filter shows the narrowing, named in the page's words; the second level keeps it.
    expect(html).toMatch(/<option value="region:West" selected="">/)
    expect(html).toContain('data-cc-scope="region"')
    expect(html).toMatch(/data-cc-scope-label[^>]*>West</)
    expect(sectionOf(html, 'second-level')).toContain('href="/analytics/command-center/category/second/Skin%20care?classB=Face+care&amp;scope=region&amp;region=West&amp;lang=en"')

    // One pharmacy: its code in the filter, its figures in every section.
    const one = drawPage(`${TOP_URL}?scope=store&store=P166`, [[store, categoryFixture({ scope: store.scope })]])
    expect(one).toContain('value="P166"')
    expect(sectionOf(one, 'sales')).toContain('38,400')
    expect(sectionOf(one, 'product-health')).toContain('61,000')
    expect(sectionOf(one, 'promotion')).toContain('22.0%')
  })

  it('the period: the server is asked in its own words, and every link keeps the page period', async () => {
    // Dates without both ends are not a period: the server's default (no period named).
    expect(categoryRequestOf({ level: 'top', code: 'Skin care' }, new URLSearchParams('period=dates&from=2026-10-01'))).toEqual(top)
    const dates = categoryRequestOf({ level: 'top', code: 'Skin care' }, new URLSearchParams('period=dates&from=2026-10-01&to=2026-10-14'))
    expect(dates).toEqual({ ...top, period: 'dates', from: '2026-10-01', to: '2026-10-14' })
    api.get.mockClear()
    api.get.mockResolvedValue(categoryFixture())
    await categoryProfileQuery(dates).queryFn()
    await categoryProfileQuery({ ...top, period: 'ytd' }).queryFn()
    expect(api.get.mock.calls).toEqual([
      ['CommandCenter/Category', { level: 'top', category: 'Skin care', period: '2026-10-01..2026-10-14' }],
      ['CommandCenter/Category', { level: 'top', category: 'Skin care', period: 'year-to-date' }],
    ])
    expect(withPeriod(new URLSearchParams('scope=region&region=West&lang=ar'), { period: 'ytd' }).toString()).toBe('scope=region&region=West&lang=ar&period=ytd')
    const html = drawPage(`${TOP_URL}?period=dates&from=2026-10-01&to=2026-10-14`, [[dates, categoryFixture()]])
    expect(html).toMatch(/data-cc-period-picker="dates"/)
    expect(sectionOf(html, 'second-level')).toContain(
      'href="/analytics/command-center/category/second/Skin%20care?classB=Face+care&amp;period=dates&amp;from=2026-10-01&amp;to=2026-10-14&amp;lang=en"',
    )
    expect(sectionOf(html, 'selling')).toContain('href="/analytics/command-center/store/P166?period=dates&amp;from=2026-10-01&amp;to=2026-10-14&amp;lang=en"')
    expect(sectionOf(html, 'sales')).toContain('href="/analytics/command-center/category/top/Hair%20care?period=dates&amp;from=2026-10-01&amp;to=2026-10-14&amp;lang=en"')
  })

  it('a category beside it keeps the narrowing of the page', () => {
    const region: CategoryProfileRequest = { ...top, scope: { kind: 'region', region: 'West' } }
    const html = drawPage(`${TOP_URL}?scope=region&region=West`, [[region, categoryFixture({ scope: region.scope })]])
    expect(sectionOf(html, 'sales')).toContain('href="/analytics/command-center/category/top/Hair%20care?scope=region&amp;region=West&amp;lang=en"')
  })

  it('the sections stand in the server’s order, each drawn from its typed part with the page’s words', () => {
    const html = drawPage(TOP_URL, [[top, categoryFixture()]])
    const order = ['sales', 'second-level', 'product-health', 'promotion', 'selling', 'selling-regions', 'margin'].map((key) => html.indexOf(`data-cc-profile-section="${key}"`))
    expect(order.every((at) => at > -1)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    // Sales and share: this category and the ones beside it, the money including VAT, growth as a percent.
    const sales = sectionOf(html, 'sales')
    expect(sales).toContain('Sales and share')
    expect(sales).toContain('4,200,000')
    expect(sales).toContain('11.2%')
    expect(sales).toContain('4.1%')
    expect(sales).toContain('Money figures include VAT.')
    // Review (bidi.md): each range of the growth note is formatted to one string and isolated once — never two ends.
    expect(sales).toContain(`the 90 days ${fsi(formatRange('2026-08-24', '2026-11-21'))} against ${fsi(formatRange('2026-05-26', '2026-08-23'))}.`)
    // Product health: its classes in the page's words, stock at cost.
    const health = sectionOf(html, 'product-health')
    expect(health).toContain('Star')
    expect(health).toContain('214')
    expect(health).toContain('2026-11-21')
    // Promotion: the share on promotion and the discounts.
    expect(sectionOf(html, 'promotion')).toContain('96,000')
    // Against peers: each pharmacy's share less its peers' median, in points, with its direction.
    const selling = sectionOf(html, 'selling')
    expect(selling).toContain('+3.4 pts')
    expect(selling).toContain('Over')
    expect(sectionOf(html, 'selling-regions')).toMatch(/>West</)

    // A product-health night the server does not have: its reason, no figure.
    const profile = categoryFixture()
    profile.productHealth = { available: false, reason: 'The product-health agent has not finished a night yet.', snapshot: '', classes: [], storedDeadStockValue: null }
    const none = sectionOf(drawPage(TOP_URL, [[top, profile]]), 'product-health')
    expect(none).toContain('data-cc-state="not-available-yet"')
    expect(none).toContain('The product-health agent has not finished a night yet.')
    expect(none).not.toContain('<table')

    // In Arabic: the page's own words.
    const ar = drawPage(`${TOP_URL}?lang=ar`, [[{ ...top, lang: 'ar' }, categoryFixture()]])
    expect(ar).toMatch(/^<div dir="rtl" lang="ar"/)
    expect(sectionOf(ar, 'sales')).toContain('المبيعات والحصة')
    expect(ar).not.toContain('Sales and share')
  })

  it('the four missing sections show "not available yet" with their reason', () => {
    const html = drawPage(TOP_URL, [[top, categoryFixture()]])
    const missing = [
      ['margin', 'Margin', 'finance has not named the cost to use for margin'],
      ['availability', 'Availability', 'availability needs the stock kept every night'],
      ['price-index', 'Price index', 'the price index covers only the watched items'],
      ['private-label', 'Private label', 'the private-label flag is not in the item dimension'],
    ]
    for (const [key, title, reason] of missing) {
      const section = sectionOf(html, key)
      expect(section).toContain('data-cc-state="not-available-yet"')
      expect(section).toContain(title)
      expect(section).toContain('Not available yet')
      expect(section).toContain(reason)
      expect(section).not.toContain('<table')
    }
    expect(sectionOf(html, 'sales')).toContain('data-cc-state="ok"')
    expect(sectionOf(html, 'sales')).not.toContain('Not available yet')

    // In Arabic: the page's words; the server writes these reasons in English only (a BackOffice follow-up).
    const ar = drawPage(`${TOP_URL}?lang=ar`, [[{ ...top, lang: 'ar' }, categoryFixture()]])
    expect(sectionOf(ar, 'margin')).toContain('غير متاح بعد')
    expect(sectionOf(ar, 'margin')).toContain('الهامش')
    expect(ar).not.toContain('>Not available yet<')
  })

  it('a pharmacy in the over- and under-selling list opens its store profile', () => {
    const html = drawPage(TOP_URL, [[top, categoryFixture()]])
    const stores = sectionOf(html, 'selling')
    // The store profile (948), not the home's scorecard panel; the code isolated as a machine value.
    expect(stores).toMatch(/<a [^>]*data-cc-target="store" href="\/analytics\/command-center\/store\/P166\?lang=en"[^>]*><bdi dir="ltr">P166<\/bdi><\/a>/)
    expect(stores).toContain('href="/analytics/command-center/store/P412?lang=en"')
    expect(stores).not.toContain('?store=P166')
    const ar = drawPage(`${TOP_URL}?lang=ar`, [[{ ...top, lang: 'ar' }, categoryFixture()]])
    expect(sectionOf(ar, 'selling')).toContain('href="/analytics/command-center/store/P166?lang=ar"')
  })

  it('Export asks the server for the workbook of the same category, narrowing and period', async () => {
    const request: CategoryProfileRequest = { ...second, scope: { kind: 'store', storeCode: 'P166' }, period: 'ytd', lang: 'ar' }
    api.get.mockClear()
    api.get.mockResolvedValueOnce(categoryFixture({ level: 'second', scope: request.scope }))
    api.blob.mockResolvedValueOnce({ blob: new Blob(['x']), filename: 'category.xlsx' })
    await categoryProfileQuery(request).queryFn()
    await expect(categoryProfileApi.export(request)).resolves.toMatchObject({ filename: 'category.xlsx' })
    const asked = { level: 'second', category: 'Skin care', classB: 'Face care', store: 'P166', period: 'year-to-date' }
    expect(api.get).toHaveBeenCalledWith('CommandCenter/Category', asked)
    expect(api.blob).toHaveBeenCalledWith('CommandCenter/Category/Export', asked)
    const html = drawPage(TOP_URL, [[top, categoryFixture()]])
    expect(html).toMatch(/<button[^>]*data-cc-export[^>]*>.*Export<\/button>/)
  })
})

/** The markup of one profile section, from its opening tag to the next section's. */
const sectionOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-profile-section="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-profile-section="', at + 1)
  return html.slice(at, next === -1 ? undefined : next)
}

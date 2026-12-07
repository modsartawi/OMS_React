/**
 * oms 1046 (BackOffice spec 4773, ticket 4776): a category manager's page, "My categories" — each of their top-level
 * categories with its price index per competitor, its coverage, its open price alerts and (only when the route returns
 * them) its open and overdue cluster alerts. Rendered as static markup with the permissions answer and the route's answers
 * seeded in the query cache, in the shape the shipped server sends (`__fixtures__/price-index.ts`).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { MY_CATEGORIES_PATH, myCategoriesHref } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, permissionsOf, type PermissionsAnswer } from '@/core/permissions'
import { ANALYTICS_MENU } from '@/layout/menu-analytics'
import { resolveMenu } from '@/layout/useVisibleMenu'
import { canOpenCommandCenter } from './access'
import type { CcCategoryManagerList, CcCategoryManagerView } from '@/core/models/command-center-price-index'
import MyCategoriesPage from './MyCategoriesPage'
import { coverageNotKnownLine, managerListFixture, managerViewFixture, NO_NIGHT, withoutClusterAlerts } from './__fixtures__/price-index'
import { MY_CATEGORIES_KEYS, myCategoriesQuery } from './my-categories-api'
import { withManager } from './my-categories-view'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

afterEach(() => api.get.mockReset())

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

function draw({
  url = MY_CATEGORIES_PATH,
  screens = ['Analytics:03', 'PriceWatch:03', 'ClusterAlerts:03'],
  view = managerViewFixture() as CcCategoryManagerView | Error,
  list = managerListFixture() as CcCategoryManagerList | Error,
} = {}): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  const manager = new URLSearchParams(url.split('?')[1] ?? '').get('manager') ?? ''
  const seed = (key: readonly unknown[], value: unknown) =>
    value instanceof Error
      ? client.getQueryCache().build(client, { queryKey: key }).setState({ status: 'error', error: value, errorUpdatedAt: 1, fetchStatus: 'idle' })
      : client.setQueryData(key, value)
  seed(MY_CATEGORIES_KEYS.page(manager), view)
  seed(MY_CATEGORIES_KEYS.managers, list)
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(MyCategoriesPage))))
}

/** One category's rows, from its first row to the next category's. */
const categoryOf = (html: string, code: string): string => {
  const at = html.indexOf(`data-cc-mc-category="${code}"`)
  expect(at, code).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-mc-category="', at + 1)
  return html.slice(at, next === -1 ? html.indexOf('</tbody>', at) : next)
}

describe('my categories', () => {
  it('the cluster alerts column is absent when the route does not return it', () => {
    const html = draw()
    expect(html).toContain('data-cc-my-categories')
    // Shown: its heading and each category's open and overdue counts.
    expect(html).toContain('data-cc-mc-head="clusterAlerts"')
    const baby = categoryOf(html, 'A001')
    expect(baby).toMatch(/data-cc-mc-cluster-alerts[^]*3[^]*1/)
    expect(baby).toContain('BABY CARE')

    // Cluster alerts off (`clusterAlertsShown` false, the member absent): no heading, no cell, nothing in its place.
    const off = draw({ view: withoutClusterAlerts() })
    expect(off).toContain('data-cc-my-categories')
    expect(off).not.toContain('data-cc-mc-head="clusterAlerts"')
    expect(off).not.toContain('data-cc-mc-cluster-alerts')
    expect(off).not.toContain('Cluster alerts')
    // The rest of the page is unchanged: the price alerts still stand.
    expect(off).toContain('data-cc-mc-head="priceAlerts"')
    expect(categoryOf(off, 'A001')).toContain('data-cc-mc-price-alerts')
  })

  it('links are absent without the grant of the page they open', () => {
    // Every grant: the category opens its profile, the price alerts their list in the price room (that category's open
    // alerts of every manager), the cluster alerts their list.
    const all = categoryOf(draw(), 'A001')
    expect(all).toContain('href="/analytics/command-center/category/top/BABY%20CARE?lang=en"')
    expect(all).toMatch(/data-cc-mc-link="price-alerts"[^>]*href="\/analytics\/price-command-center\?tab=alerts&amp;scope=all&amp;state=open&amp;category=A001"|href="\/analytics\/price-command-center\?tab=alerts&amp;scope=all&amp;state=open&amp;category=A001"[^>]*data-cc-mc-link="price-alerts"/)
    expect(all).toContain('href="/analytics/command-center/cluster-alerts?lang=en"')

    // Without the price room's grant (the server's `canOpenPriceRoom`): the count stays, its link goes.
    const noPrice = categoryOf(draw({ view: managerViewFixture({ canOpenPriceRoom: false }) }), 'A001')
    expect(noPrice).toMatch(/data-cc-mc-price-alerts=""[^>]*><bdi dir="ltr">7<\/bdi>/)
    expect(noPrice).not.toContain('/analytics/price-command-center')
    expect(noPrice).toContain('/analytics/command-center/cluster-alerts')

    // Without `ClusterAlerts:03`: the counts stay, their link goes.
    const noCluster = categoryOf(draw({ screens: ['Analytics:03', 'PriceWatch:03'] }), 'A001')
    expect(noCluster).toContain('data-cc-mc-cluster-alerts')
    expect(noCluster).not.toContain('/analytics/command-center/cluster-alerts')
    expect(noCluster).toContain('/analytics/price-command-center')

    // Another manager's page: the cluster alerts list over every category.
    const other = draw({ url: `${MY_CATEGORIES_PATH}?manager=U456`, view: managerViewFixture({ isMe: false, manager: { userId: 'U456', name: null, categoryManagers: ['MANAGER TWO'] } }) })
    expect(other).toContain('href="/analytics/command-center/cluster-alerts?all=1&amp;lang=en"')
  })

  it('Arabic, right to left', () => {
    const html = draw({ url: `${MY_CATEGORIES_PATH}?lang=ar` })
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    expect(html).toContain('فئاتي')
    expect(html).toContain('فئاتك')
    expect(html).toContain('تنبيهات الأسعار المفتوحة')
    expect(html).toContain('تنبيهات العناقيد')
    const baby = categoryOf(html, 'A001')
    expect(baby).toContain('المنافس أغلى')
    expect(baby).toContain('مفتوحة')
    expect(baby).toContain('عدد الأصناف قليل جداً للقراءة')
    expect(baby).toContain('href="/analytics/command-center/category/top/BABY%20CARE?lang=ar"')
    expect(html).toContain('أعلى من 100 يعني أن المنافس أغلى')
    for (const english of ['My categories', 'Your categories', 'Open price alerts', 'The competitor is dearer']) expect(html).not.toContain(english)
  })

  it('another manager, or the categories no one owns: chosen in the picker, named in the URL', () => {
    // The picker lists me, every manager with their categories, and the categories no manager owns.
    const html = draw()
    expect(html).toContain('data-cc-mc-picker')
    expect(html).toMatch(/<option value="" selected="">My own categories<\/option>/)
    expect(html).toContain('>⁨Category manager one⁩ (2)</option>')
    expect(html).toContain('<option value="U456">⁨U456⁩ (1)</option>')
    expect(html).toContain('<option value="none">No category manager (4)</option>')
    expect(withManager(new URLSearchParams('lang=ar'), 'U456').toString()).toBe('lang=ar&manager=U456')
    expect(withManager(new URLSearchParams('manager=U456&lang=ar'), '').toString()).toBe('lang=ar')
    expect(myCategoriesHref({ manager: 'none', lang: 'en' })).toBe('/analytics/command-center/my-categories?manager=none&lang=en')

    // The route is asked for the manager the URL names; the reader's own page names none.
    api.get.mockResolvedValue(managerViewFixture())
    void myCategoriesQuery('').queryFn()
    void myCategoriesQuery('none').queryFn()
    expect(api.get.mock.calls).toEqual([['CommandCenter/CategoryManager', undefined], ['CommandCenter/CategoryManager', { manager: 'none' }]])

    const other = draw({ url: `${MY_CATEGORIES_PATH}?manager=U456`, view: managerViewFixture({ isMe: false, manager: { userId: 'U456', name: null, categoryManagers: ['MANAGER TWO'] } }) })
    expect(other).toContain('Categories of ⁨U456⁩')
    expect(other).toMatch(/<option value="U456" selected="">/)
    const none = draw({ url: `${MY_CATEGORIES_PATH}?manager=none`, view: managerViewFixture({ manager: null, isMe: false, unowned: true }) })
    expect(none).toContain('Categories with no category manager')
  })

  it('with the price index switched off the page says so; what the server cannot read says “not available”, never 0', () => {
    const off = draw({ view: new ApiError('unknown', 'Something unexpected happened (404).', 404) })
    expect(off).toContain('data-cc-mc-off')
    expect(off).toContain('My categories is switched off')
    expect(off).not.toContain('<table')

    const view = managerViewFixture({ priceAlertsAvailable: false, managersAvailable: false })
    view.categories = view.categories.map((c) => ({ ...c, priceAlerts: null }))
    const { clusterAlerts: _unknown, ...noClusterCount } = view.categories[1]
    view.categories[1] = noClusterCount
    const html = draw({ view })
    expect(html).toContain('The price alerts could not be read')
    expect(html).toContain('The category managers could not be read')
    expect(categoryOf(html, 'A001')).toMatch(/data-cc-mc-price-alerts=""[^>]*><span[^>]*>Not available</)
    expect(categoryOf(html, 'A007')).toMatch(/data-cc-mc-cluster-alerts=""[^>]*><span[^>]*>Not available</)

    // No night yet: the server's sentence once, and each category without figures.
    const noNight = managerViewFixture({ priceIndexAvailable: false, priceIndexMessage: NO_NIGHT, night: '', dataAsOf: '', coverageLimit: null })
    noNight.categories = noNight.categories.map((c) => ({ ...c, competitors: [] }))
    const blank = draw({ view: noNight })
    expect(blank).toContain('Not available yet: no night has read the price index.')
    expect(blank).not.toContain('data-cc-price-competitor')
  })

  it('coverage not known: the figures stay, the coverage cell says “Not known” with the server’s sentence', () => {
    const view = managerViewFixture()
    view.categories[0] = { ...view.categories[0], competitors: [coverageNotKnownLine('NAHDI'), coverageNotKnownLine('ORANGE', { message: null })] }
    const rows = categoryOf(draw({ view }), 'A001')
    expect(rows).not.toContain('data-cc-price-sentence')
    expect(rows).toContain('101.8')
    expect(rows).toMatch(/data-cc-price-coverage="not-known"[^>]*title="[^"]*Coverage not known: the night read the prices before the day&#x27;s sales were ready\.[^"]*"[^>]*>Not known</)
    // No sentence from the server: the label alone.
    expect(rows.match(/data-cc-price-coverage="not-known"/g)).toHaveLength(2)
    expect(rows.match(/data-cc-price-coverage="not-known"[^>]*title=/g)).toHaveLength(1)

    const ar = categoryOf(draw({ url: `${MY_CATEGORIES_PATH}?lang=ar`, view }), 'A001')
    expect(ar).toMatch(/data-cc-price-coverage="not-known"[^>]*title="[^"]*التغطية غير معروفة[^"]*"[^>]*>غير معروفة</)
  })

  it('the page and its menu entry are behind the command center’s view grant', () => {
    expect(draw({ screens: ['PriceWatch:03'] })).not.toContain('data-cc-my-categories')
    const leaf = ANALYTICS_MENU.items?.find((i) => i.routerLink === MY_CATEGORIES_PATH)
    expect(leaf?.labelKey).toBe('command-center:menu.myCategories')
    expect(leaf?.requires).toBe(canOpenCommandCenter)
    const offersLeaf = (screens: string[], commandCenterOn: boolean) =>
      resolveMenu([ANALYTICS_MENU], permissionsOf({ screens, extras: { ...answer(screens).extras, commandCenterOn } }))
        .items.flatMap((g) => g.items ?? [])
        .some((i) => i.routerLink === MY_CATEGORIES_PATH)
    expect(offersLeaf(['Analytics:03'], true)).toBe(true)
    expect(offersLeaf([], true)).toBe(false)
    expect(offersLeaf(['Analytics:03'], false)).toBe(false)
  })
})


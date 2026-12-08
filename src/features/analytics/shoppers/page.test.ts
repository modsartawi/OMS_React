/**
 * oms 1059 (BackOffice spec 4952, tickets 4953-4955): the Shoppers page, rendered as static markup with the permissions
 * answer and the chain's reading seeded in the query cache (`@/core/shoppers/__fixtures__/shoppers`, the wire shape of BO
 * `ShopperReading`).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '@/core/i18n'
import { ApiError } from '@/core/api'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { ShopperReading } from '@/core/models/shoppers'
import { readingFixture } from '@/core/shoppers/__fixtures__/shoppers'
import { stripIsolates } from '@/core/util/bidi'
import ShoppersPage from './ShoppersPage'
import { isShoppersOff, readingQuery } from './api'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: false, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const drawPage = (url = '/analytics/shoppers', reading: ShopperReading | null = readingFixture(), screens = ['Analytics:03']) => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  if (reading) client.setQueryData(readingQuery().queryKey, reading)
  return stripIsolates(
    renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(ShoppersPage)))),
  )
}

/** The markup of the element carrying `attribute`, up to the next section. */
const sectionOf = (html: string, key: string): string => {
  const start = html.indexOf(`data-shoppers-section="${key}"`)
  expect(start, key).toBeGreaterThan(-1)
  const next = html.indexOf('data-shoppers-section=', start + 10)
  return html.slice(start, next === -1 ? undefined : next)
}

/** The text of every `<tr data-shoppers-row="…">` in a section, keyed by its row. */
const rowsOf = (section: string): Record<string, string> =>
  Object.fromEntries(
    [...section.matchAll(/<tr[^>]*data-shoppers-row="([^"]+)"[^>]*>(.*?)<\/tr>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')]),
  )

beforeEach(() => vi.stubEnv('VITE_SHOPPERS', 'on'))
afterEach(() => vi.unstubAllEnvs())

describe('the Shoppers page', () => {
  it('is hidden until the build switch: the app not-found, even with the grant', () => {
    vi.stubEnv('VITE_SHOPPERS', '')
    expect(drawPage()).toBe('')
  })

  it('reads the chain reading from the server route', async () => {
    api.get.mockResolvedValueOnce(readingFixture())
    await readingQuery().queryFn()
    expect(api.get).toHaveBeenCalledWith('Analytics/Shoppers/Read')
  })

  it("shows each grouping's total, so the groups can be seen to add up", () => {
    const html = drawPage()
    // The fixture's frequency groups: 600 + 500 + 300 + 100 = 1,500 members; SAR 150,000 + 250,000 + 300,000 + 200,000.
    const frequency = rowsOf(sectionOf(html, 'frequency'))
    expect(Object.keys(frequency)).toEqual(['one_time', 'occasional', 'repeat', 'regular', 'total'])
    expect(frequency.one_time).toContain('|600|')
    expect(frequency.regular).toContain('|100|')
    expect(frequency.total).toContain('|1,500|')
    expect(frequency.total).toContain('SAR 900,000')
    // By months active: twelve rows and the same total.
    const months = rowsOf(sectionOf(html, 'months'))
    expect(Object.keys(months)).toHaveLength(13)
    expect(months.total).toContain('|1,500|')
    // By both groups: each row ends in its frequency group's total, the last row holds the promotion groups' totals, and
    // the corner the chain's.
    const both = rowsOf(sectionOf(html, 'both'))
    expect(both.one_time.endsWith('|600|')).toBe(true)
    expect(both.total).toContain('|700|')
    expect(both.total.endsWith('|1,500|')).toBe(true)
    // Coverage's total names the categories it leaves out.
    const coverage = sectionOf(html, 'coverage')
    expect(rowsOf(coverage).total).toContain('SAR 300,000')
    expect(coverage).toContain('too few members to show): 1')
  })

  it('coverage: a category left out of the total says so on its row, and the total says it is of the categories shown', () => {
    // BO ShopperReadingService: a category whose members are hidden (fewer than the minimum, or withheld beside one) is
    // listed but left out of the total whole.
    const rows = rowsOf(sectionOf(drawPage(), 'coverage'))
    expect(rows['Baby care']).toContain('Not in the total')
    expect(rows['Skin care']).not.toContain('Not in the total')
    expect(rows.total).toContain('Total of the categories shown')
    const html = sectionOf(drawPage(), 'coverage')
    expect(html).toMatch(/data-shoppers-row="Baby care"[^>]*data-shoppers-left-out=""/)
    expect(html).not.toMatch(/data-shoppers-row="Skin care"[^>]*data-shoppers-left-out/)
  })

  it('the plain counts (visits, receipts) are machine values, isolated left to right', () => {
    const totals = sectionOf(drawPage(), 'totals')
    for (const key of ['visits', 'promotionVisits', 'receipts', 'promotionReceipts'])
      expect(totals).toMatch(new RegExp(`data-shoppers-total="${key}".*?<dd[^>]*><bdi dir="ltr">[\\d,]+</bdi></dd>`))
  })

  it('"fewer than 20" is shown as words, never a number; a withheld figure is shown as nothing', () => {
    const promotion = rowsOf(sectionOf(drawPage(), 'promotion'))
    expect(promotion.only).toContain('Fewer than 20')
    expect(promotion.mostly).not.toMatch(/\d/)
    expect(promotion.mostly).not.toContain('Fewer')
    const sensitivity = rowsOf(sectionOf(drawPage(), 'sensitivity'))
    expect(sensitivity.one_time).toContain('Fewer than 20')
  })

  it("draws the server's group names and definitions, not words of its own", () => {
    const html = drawPage()
    for (const words of ['Once only', 'Now and then', 'Every month', 'A member is a loyalty number on a receipt (server words).']) expect(html).toContain(words)
  })

  it('in Arabic: right to left, its own words in Arabic and the server Arabic names and definitions', () => {
    const html = drawPage('/analytics/shoppers?lang=ar')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('lang="ar"')
    expect(html).toContain('المتسوقون')
    expect(html).toContain('مرة فقط')
    expect(html).toContain('العضو رقم ولاء على إيصال (كلمات الخادم).')
    expect(html).toContain('أقل من 20')
    expect(html).not.toContain('Once only')
  })

  it('says so before the first night, and shows no figure', () => {
    const html = drawPage('/analytics/shoppers', { ...readingFixture(), available: false, byFrequencyGroup: [] })
    expect(html).toContain('has not been built yet')
    expect(html).not.toContain('data-shoppers-section="frequency"')
  })

  it('reads a bare 404 as the server switch off, and a coded refusal as a refusal', () => {
    expect(isShoppersOff(new ApiError('business', 'not found', 404))).toBe(true)
    expect(isShoppersOff(new ApiError('business', 'refused', 404, [{ errorCode: 'ANALYTICS-401', internalErrorCode: '', errorMessage: 'refused' }]))).toBe(false)
    expect(isShoppersOff(new ApiError('server', 'boom', 500))).toBe(false)
  })
})

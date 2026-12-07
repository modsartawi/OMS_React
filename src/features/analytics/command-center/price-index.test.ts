/**
 * oms 1046 (BackOffice spec 4773, ticket 4774): the category profile's price section — the index per competitor with its
 * coverage, from the latest price-index night. Rendered as static markup with the answer seeded in the query cache, in the
 * shape the shipped server sends (`__fixtures__/price-index.ts`, from BO `CommandCenterCategoryPriceIndex`).
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import '@/core/i18n'
import { CATEGORY_PROFILE_PATTERN } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { CcCategoryProfile } from '@/core/models/command-center'
import CategoryProfilePage from './CategoryProfilePage'
import type { CategoryProfileRequest } from './category-profile'
import { categoryProfileQuery } from './category-profile-api'
import { categoryFixture } from './__fixtures__/category'
import { coverageNotKnownLine, NO_NIGHT, notMatchedLine, priceIndexFixture, pricedCategoryFixture, shownLine, tooFewLine } from './__fixtures__/price-index'

const answer: PermissionsAnswer = {
  screens: ['Analytics:03'],
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
}

const top = (lang: 'en' | 'ar' = 'en'): CategoryProfileRequest => ({ level: 'top', code: 'Skin care', scope: { kind: 'chain' }, lang })

const drawProfile = (profile: CcCategoryProfile, lang: 'en' | 'ar' = 'en'): string => {
  const client = new QueryClient()
  client.setQueryData(PERMISSIONS_KEY, answer)
  client.setQueryData(categoryProfileQuery(top(lang)).queryKey, profile)
  return renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(
        MemoryRouter,
        { initialEntries: [`/analytics/command-center/category/top/Skin%20care?lang=${lang}`] },
        createElement(Routes, null, createElement(Route, { path: CATEGORY_PROFILE_PATTERN, element: createElement(CategoryProfilePage) })),
      ),
    ),
  )
}

/** The markup of one profile section, from its opening tag to the next section's. */
const sectionOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-profile-section="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  const next = html.indexOf('data-cc-profile-section="', at + 1)
  return html.slice(at, next === -1 ? undefined : next)
}

describe('the price index on the category profile', () => {
  it('with the price index switch off the profile shows today’s “not available” sentence', () => {
    // Off, the server sends no `priceIndex` and keeps `price-index` in its "not available yet" list (BO 4774).
    const html = drawProfile(categoryFixture())
    const section = sectionOf(html, 'price-index')
    expect(section).toContain('data-cc-state="not-available-yet"')
    expect(section).toContain('Not available yet')
    expect(section).toContain('the price index covers only the watched items')
    expect(section).not.toContain('<table')
    expect(html).not.toContain('data-cc-price-index')
    expect(html).not.toContain('/analytics/price-command-center')
  })

  it('above 100 reads “the competitor is dearer” in words, not only as a number', () => {
    const html = drawProfile(pricedCategoryFixture())
    const section = sectionOf(html, 'price-index')
    expect(section).toContain('data-cc-state="ok"')
    // One row per competitor, the indexes with us at 100 (shares x 100, one decimal).
    const nahdi = rowOf(section, 'NAHDI')
    expect(nahdi).toContain('104.2')
    expect(nahdi).toContain('101.8')
    expect(nahdi).toContain('102.1')
    // Shelf and paid, for the day and for the 7 days ending on it.
    expect(nahdi).toContain('103.8')
    expect(nahdi).toContain('The competitor is dearer')
    // Below 100: cheaper, in words; 100.0 as shown is level, never called dearer.
    expect(rowOf(section, 'ORANGE')).toContain('The competitor is cheaper')
    expect(rowOf(section, 'UNITED')).toContain('Level with us')
    expect(rowOf(section, 'UNITED')).not.toContain('dearer')
    // The change against last week: this week's paid index less last week's, in points; unknown is not 0.
    expect(nahdi).toContain('+1.6')
    expect(rowOf(section, 'ORANGE')).toContain('-1.4')
    expect(rowOf(section, 'UNITED')).toMatch(/data-cc-price-change=""[^>]*>[^<]*Not known/)
    // The products in the index and the coverage beside it; the basis and the price day.
    expect(nahdi).toContain('412')
    expect(nahdi).toContain('36.0%')
    expect(section).toContain('above 100 the competitor is dearer')
    expect(section).toContain('2026-12-03')
    // Not in the "not available yet" list any more.
    expect(html.match(/data-cc-profile-section="price-index"/g)).toHaveLength(1)
  })

  it('an index under the coverage limit shows the sentence and no number', () => {
    const profile = pricedCategoryFixture(priceIndexFixture({ competitors: [shownLine('NAHDI'), tooFewLine('ORANGE'), notMatchedLine('UNITED')] }))
    const section = sectionOf(drawProfile(profile), 'price-index')
    const few = rowOf(section, 'ORANGE')
    expect(few).toContain('data-cc-price-sentence="too-few"')
    expect(few).toContain('too few products to read')
    // No index, no change, no product count and no tone: only the server's sentence (its coverage is in its words).
    expect(few).not.toMatch(/<bdi dir="ltr">\d/)
    expect(few).not.toContain('data-cc-price-tone')
    expect(few).not.toContain('data-cc-price-change')
    // No product matched: "not available", never 0.
    const none = rowOf(section, 'UNITED')
    expect(none).toContain('data-cc-price-sentence="not-available"')
    expect(none).toContain('no product of this category is matched with this competitor')
    expect(none).not.toMatch(/<bdi dir="ltr">\d/)
    // The limit is said under the table.
    expect(section).toContain('Under ')
    expect(section).toContain('10.0%')
    expect(section).toContain('too few products to read.')

    // No night yet: the server's sentence, no table, in the page language.
    const empty = priceIndexFixture({ available: false, night: '', dataAsOf: '', message: NO_NIGHT, coverageLimit: null, competitors: [] })
    const blank = sectionOf(drawProfile(pricedCategoryFixture(empty)), 'price-index')
    expect(blank).toContain('Not available yet: no night has read the price index.')
    expect(blank).not.toContain('<table')
  })

  it('coverage not known: the figures stay, the coverage cell says “Not known” with the server’s sentence', () => {
    const profile = pricedCategoryFixture(priceIndexFixture({ competitors: [coverageNotKnownLine('NAHDI'), coverageNotKnownLine('ORANGE', { message: null })] }))
    const section = sectionOf(drawProfile(profile), 'price-index')
    const nahdi = rowOf(section, 'NAHDI')
    // Drawn as a shown line: the indexes and the product count stay.
    expect(nahdi).not.toContain('data-cc-price-sentence')
    expect(nahdi).toContain('104.2')
    expect(nahdi).toContain('412')
    // The coverage cell is never empty: the short label, the server's sentence as its tooltip.
    expect(nahdi).toMatch(/data-cc-price-coverage="not-known"[^>]*title="[^"]*Coverage not known: the night read the prices before the day&#x27;s sales were ready\.[^"]*"[^>]*>Not known</)
    // No sentence from the server: the label alone.
    const orange = rowOf(section, 'ORANGE')
    expect(orange).toMatch(/data-cc-price-coverage="not-known"[^>]*>Not known</)
    expect(orange).not.toMatch(/data-cc-price-coverage="not-known"[^>]*title=/)

    const ar = rowOf(sectionOf(drawProfile(profile, 'ar'), 'price-index'), 'NAHDI')
    expect(ar).toMatch(/data-cc-price-coverage="not-known"[^>]*title="[^"]*التغطية غير معروفة: قُرئت الأسعار قبل أن تكتمل مبيعات اليوم\.[^"]*"[^>]*>غير معروفة</)
  })

  it('the price command center’s link is absent without its grant', () => {
    // The server says whether the reader holds `PriceWatch:03` (decision P7).
    const held = sectionOf(drawProfile(pricedCategoryFixture(priceIndexFixture({ canOpenPriceRoom: true }))), 'price-index')
    expect(held).toContain('href="/analytics/price-command-center?tab=index"')
    expect(held).toContain('Open the price command center')
    const without = drawProfile(pricedCategoryFixture(priceIndexFixture({ canOpenPriceRoom: false })))
    expect(sectionOf(without, 'price-index')).toContain('104.2')
    expect(without).not.toContain('/analytics/price-command-center')
    expect(without).not.toContain('Open the price command center')
  })

  it('Arabic, right to left: the page’s words and the server’s Arabic sentences', () => {
    const profile = pricedCategoryFixture(priceIndexFixture({ competitors: [shownLine('NAHDI'), shownLine('ORANGE', { paid: 0.976 }), tooFewLine('UNITED')] }))
    const html = drawProfile(profile, 'ar')
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    const section = sectionOf(html, 'price-index')
    expect(section).toContain('مؤشر الأسعار')
    expect(rowOf(section, 'NAHDI')).toContain('المنافس أغلى')
    expect(rowOf(section, 'ORANGE')).toContain('المنافس أرخص')
    expect(section).toContain('مؤشر السعر المدفوع')
    expect(section).toContain('أعلى من 100 يعني أن المنافس أغلى')
    expect(rowOf(section, 'UNITED')).toContain('عدد الأصناف قليل جداً للقراءة')
    expect(section).toContain('افتح مركز قيادة الأسعار')
    // Figures and codes stay left to right, isolated whole.
    expect(rowOf(section, 'NAHDI')).toContain('<bdi dir="ltr">101.8</bdi>')
    expect(rowOf(section, 'NAHDI')).toContain('<bdi dir="ltr">NAHDI</bdi>')
    for (const english of ['The competitor is dearer', 'Paid index', 'Open the price command center', 'too few products']) expect(section).not.toContain(english)
  })
})

/** One competitor's row of the price table. */
const rowOf = (html: string, competitor: string): string => {
  const at = html.indexOf(`data-cc-price-competitor="${competitor}"`)
  expect(at, competitor).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</tr>', at))
}

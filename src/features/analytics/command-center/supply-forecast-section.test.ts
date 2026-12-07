/**
 * oms 1050 (BackOffice spec 4791 ticket 4799): the supply page's forecast accuracy section, rendered as static markup with the
 * room's answer seeded in the query cache in the shape the shipped server sends (`__fixtures__/supply.ts`), as
 * `supply-sections.test.ts` does. The section is absent when the route does not return it; the bias reads in words; no colour
 * carries meaning; Arabic and English, right to left; every label in both locale files.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import '@/core/i18n'
import { SUPPLY_PATH } from '@/core/command-center-routes'
import { PERMISSIONS_KEY, type PermissionsAnswer } from '@/core/permissions'
import type { CcSupplyRoom } from '@/core/models/command-center'
import { SPEED_CLASSES } from '@/core/models/demand-planning-forecast'
import { hasLocaleKey } from '@/core/test/locale'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import SupplyPage from './SupplyPage'
import { SUPPLY_KEYS, supplySeriesQuery } from './supply-api'
import { BIAS_WORDS } from './supply-forecast'
import { forecastFixture, fullRoomFixture, restrictedRoomFixture, seriesFixture } from './__fixtures__/supply'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const withForecast = (over = {}): CcSupplyRoom => ({ ...fullRoomFixture(), forecast: forecastFixture(over) })

function draw({ room = withForecast(), url = SUPPLY_PATH }: { room?: CcSupplyRoom; url?: string } = {}): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(['Analytics:03', 'DemandPlanning:03']))
  client.setQueryData(SUPPLY_KEYS.room, room)
  client.setQueryData(supplySeriesQuery('chain', '').queryKey, seriesFixture())
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(SupplyPage))))
}

const forecastOf = (html: string): string => {
  const at = html.indexOf('data-cc-supply-section="forecast"')
  expect(at, 'the forecast section').toBeGreaterThan(-1)
  // The section holds nested sections' heads but no nested <section>: it ends at its own close.
  return html.slice(at, html.indexOf('</section>', at))
}

describe('the supply page: forecast accuracy', () => {
  it('is absent when the route does not return it: switched off (no member), null, or a reader restricted to their stores', () => {
    expect(draw({ room: fullRoomFixture() })).not.toContain('data-cc-supply-section="forecast"')
    expect(draw({ room: { ...fullRoomFixture(), forecast: null } })).not.toContain('data-cc-supply-section="forecast"')
    expect(draw({ room: { ...restrictedRoomFixture(), forecast: forecastFixture() } })).not.toContain('data-cc-supply-section="forecast"')
    expect(draw({ room: { ...fullRoomFixture(), forecast: null } })).not.toContain(en.supply.forecast.title)
  })

  it('says "not available yet" under 28 days, naming nothing technical, and draws no table', () => {
    const html = forecastOf(draw({ room: withForecast({ available: false, night: null, daysKept: 12, keptSince: '2026-11-23T00:00:00', classes: [], categories: [], warehouses: [], history: [] }) }))
    expect(html).toContain('data-cc-supply-na="forecast"')
    expect(html).toContain('Forecast accuracy is not available yet: a measure needs ⁨28⁩ days of averages, and ⁨12⁩ are kept so far.')
    expect(html).toContain('Averages kept since ⁨2026-11-23⁩.')
    expect(html).not.toContain('<table')
    expect(html).not.toMatch(/DemandPlanning:|Forecast:Accuracy/)
  })

  it('a read that failed says it could not be read, never "not available yet", and draws no table', () => {
    const empty = { available: false, night: null, daysKept: 0, keptSince: null, classes: [], categories: [], warehouses: [], history: [] }
    const html = forecastOf(draw({ room: withForecast({ ...empty, readFailed: true }) }))
    expect(html).toContain('data-cc-supply-na="forecast-read-failed"')
    expect(html).toContain(en.supply.forecast.readFailed)
    expect(html).not.toContain('not available yet')
    expect(html).not.toContain('<table')
    expect(forecastOf(draw({ room: withForecast({ ...empty, readFailed: true }), url: `${SUPPLY_PATH}?lang=ar` }))).toContain(ar.supply.forecast.readFailed)
  })

  it('error and bias per speed class over every warehouse and for each warehouse; the bias reads in words', () => {
    const html = forecastOf(draw())
    expect(html).toMatch(/data-cc-forecast-row="fast".*Daily.*<bdi dir="ltr">fast<\/bdi>.*<bdi dir="ltr">900<\/bdi>.*<bdi dir="ltr">18.3%<\/bdi>.*data-cc-forecast-bias="over">Ordered too much, by ⁨5.3%⁩/)
    expect(html).toMatch(/data-cc-forecast-row="medium".*Weekly.*41.2%.*data-cc-forecast-bias="under">Ordered too little, by ⁨8.2%⁩/)
    // Nothing sold: words, never 0%.
    expect(html).toMatch(/data-cc-forecast-row="new".*<bdi>Nothing sold<\/bdi>.*data-cc-forecast-bias="unknown">Nothing sold/)
    // Per warehouse: DR01's two classes, DR02's one.
    expect(html).toContain('data-cc-forecast-warehouse="DR01|fast"')
    expect(html).toContain('data-cc-forecast-warehouse="DR01|medium"')
    expect(html).toContain('data-cc-forecast-warehouse="DR02|fast"')
    expect(html).not.toContain('data-cc-forecast-warehouse="DR02|medium"')
    // Per class and category; an empty category in the page's words; a bias that shows as 0.0% is on the mark.
    expect(html).toMatch(/data-cc-forecast-category="fast\|".*<bdi>No category<\/bdi>.*data-cc-forecast-bias="even">On the mark/)
    // 13 weeks behind, newest first; the weeks with no stored night say so.
    expect(html.match(/data-cc-forecast-week="/g)).toHaveLength(13)
    expect(html).toMatch(/data-cc-forecast-week="2026-12-04".*data-cc-forecast-week-cell="fast".*18.3%.*Ordered too much/)
    // A class with no point that night was not measured there: never "nothing sold".
    expect(html).toMatch(/data-cc-forecast-week="2026-12-04".*data-cc-forecast-week-cell="new"><span[^>]*><span[^>]*><bdi>Not measured<\/bdi>/)
    expect(html).toMatch(/data-cc-forecast-week="2026-11-20".*data-cc-forecast-gap.*No night stored this week/)
    // Speed classes are never called a grade or a health class (O26), and no item is listed.
    expect(html).not.toMatch(/grade|health/i)
    expect(html).not.toMatch(/data-cc-supply-owed-item|data-cc-forecast-item/)
  })

  it('a class the chain did not measure reads "Not measured" in its bias too, never "Nothing sold"', () => {
    const f = forecastFixture()
    const html = forecastOf(draw({ room: withForecast({ warehouses: [...f.warehouses, { ...f.warehouses[0], speedClass: 'slow' }] }) }))
    expect(html).toMatch(/data-cc-forecast-row="slow".*?<bdi>Not measured<\/bdi>.*?data-cc-forecast-bias="unknown">Not measured</)
  })

  it('no colour carries meaning: the section uses ink and muted text only', () => {
    const html = forecastOf(draw())
    const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/))
    const coloured = classes.filter((c) => /^(text|bg|border|fill|stroke)-(red|green|amber|yellow|emerald|rose|orange|lime|destructive|success|warning|danger|ok|bad|warn)/.test(c))
    expect(coloured).toEqual([])
    // Every bias carries its word; there is no badge or dot that stands alone.
    for (const m of html.matchAll(/data-cc-forecast-bias="(\w+)">([^<]*)</g)) expect(m[2].trim().length, m[1]).toBeGreaterThan(0)
  })

  it('Arabic and English, right to left', () => {
    const html = draw({ url: `${SUPPLY_PATH}?lang=ar` })
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    const section = forecastOf(html)
    for (const words of [ar.supply.forecast.title, ar.supply.forecast.chain, ar.supply.forecast.byWarehouse, ar.supply.forecast.speedClass.fast, ar.supply.forecast.weeks.title])
      expect(section).toContain(words)
    expect(section).toContain('طُلب أكثر من اللازم، بنسبة ⁨5.3%⁩')
    expect(section).toContain('طُلب أقل من اللازم، بنسبة ⁨8.2%⁩')
    for (const words of [en.supply.forecast.title, 'Ordered too much', 'Ordered too little', 'Daily', 'Weekly', 'No night stored']) expect(section).not.toContain(words)
    // Machine values stay isolated left to right inside the right-to-left page.
    expect(section).toContain('<bdi dir="ltr">DR01</bdi>')
    expect(section).toContain('<bdi dir="ltr">2026-12-04</bdi>')
    expect(section).toContain('<bdi dir="ltr">18.3%</bdi>')
  })

  it('no hard-coded text: every key the section writes, and every key built from a code, is in both locale files', () => {
    const source = readFileSync(new URL('./SupplySections.tsx', import.meta.url), 'utf-8')
    const at = source.indexOf('// ── Forecast accuracy')
    const keys = [...source.slice(at).matchAll(/t\('([\w.]+)'/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(20)
    const built = [...BIAS_WORDS.map((w) => `supply.forecast.bias.${w}`), ...SPEED_CLASSES.map((c) => `supply.forecast.speedClass.${c}`)]
    for (const key of new Set([...keys, ...built])) for (const locale of [en, ar]) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
    // The two files carry the same keys under `supply.forecast`.
    const leaves = (node: unknown, prefix = ''): string[] =>
      typeof node === 'string' ? [prefix] : Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
    expect(leaves(ar.supply.forecast).sort()).toEqual(leaves(en.supply.forecast).sort())
    expect(source.slice(at)).not.toMatch(/>\s*[A-Za-z][A-Za-z ,.'-]{2,}\s*</)
  })
})

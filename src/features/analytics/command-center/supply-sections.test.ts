/**
 * oms 1045 (BackOffice spec 4765; routes 4768, 4769, 4770): the supply page shows what is owed, the shortages coming,
 * inbound and the three cards. Rendered as static markup with the permissions answer and the room's answer seeded in the
 * query cache, in the shape the shipped server sends (`__fixtures__/supply.ts`), as `supply.test.ts` does.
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
import { hasLocaleKey } from '@/core/test/locale'
import en from '@/locales/en/command-center.json'
import ar from '@/locales/ar/command-center.json'
import SupplyPage from './SupplyPage'
import { SUPPLY_KEYS, supplySeriesQuery } from './supply-api'
import { cardsToDraw, dpHref, sectionsOf } from './supply-view'
import { cardsFixture, fullRoomFixture, inboundFixture, owedFixture, seriesFixture, shortagesFixture, SUPPLY_BAND } from './__fixtures__/supply'

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/core/api', async (actual) => ({ ...(await actual<typeof import('@/core/api')>()), api }))

const answer = (screens: string[]): PermissionsAnswer => ({
  screens,
  extras: { fileServerReady: false, notificationCenterOn: false, commandCenterOn: true, nphiesContractVersion: '1.3', canManageRoles: false, canManageUsers: false },
  version: 'v',
})

const WITH_DP = ['Analytics:03', 'DemandPlanning:03']

function draw({ room = fullRoomFixture(), screens = WITH_DP, url = SUPPLY_PATH }: { room?: CcSupplyRoom; screens?: string[]; url?: string } = {}): string {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } })
  client.setQueryData(PERMISSIONS_KEY, answer(screens))
  client.setQueryData(SUPPLY_KEYS.room, room)
  client.setQueryData(supplySeriesQuery('chain', '').queryKey, seriesFixture())
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(MemoryRouter, { initialEntries: [url] }, createElement(SupplyPage))))
}

/** The markup of one section, from its opening tag to its close. */
const sectionOf = (html: string, key: string): string => {
  const at = html.indexOf(`data-cc-supply-section="${key}"`)
  expect(at, key).toBeGreaterThan(-1)
  return html.slice(at, html.indexOf('</section>', at))
}

describe('the supply page: owed, shortages coming, inbound and the cards', () => {
  it('draws every section and card head office is sent', () => {
    const html = draw()
    for (const key of ['owed', 'shortages', 'inbound']) sectionOf(html, key)
    for (const key of ['transfers', 'pushes', 'urgent']) expect(html).toContain(`data-cc-supply-card="${key}"`)
    // Owed: units, value at retail price and the share with a date; by warehouse, region and category; the top items.
    const owed = sectionOf(html, 'owed')
    expect(owed).toContain(en.supply.owed.title)
    expect(owed).toMatch(/data-cc-supply-owed="units".*4,200/)
    expect(owed).toMatch(/data-cc-supply-owed="expected".*40.0%/)
    for (const by of ['warehouse', 'region', 'category']) expect(owed).toContain(`data-cc-supply-owed-by="${by}"`)
    expect(owed).toContain('<bdi>No region</bdi>')
    expect(owed).toContain('data-cc-supply-owed-item="100234"')
    expect(owed).toContain('<bdi dir="ltr">2026-12-09</bdi>')
    expect(owed).toContain(en.supply.owed.noDate)
    // Shortages: the day it runs out and whether a delivery is expected.
    const shortages = sectionOf(html, 'shortages')
    expect(shortages).toMatch(/data-cc-supply-shortage="100234".*2026-12-08.*data-cc-supply-delivery="none">No delivery expected/)
    expect(shortages).toContain('Delivery expected ⁨2026-12-15⁩')
    // Inbound: due this week, late with days late and stores owed, and the suppliers whose lead time slipped.
    const inbound = sectionOf(html, 'inbound')
    expect(inbound).toContain('data-cc-supply-inbound-of="DR01"')
    expect(inbound).toMatch(/data-cc-supply-late-line="4500012345\|00010".*data-cc-supply-overdue="true"><bdi dir="ltr">7<\/bdi>/)
    expect(inbound).toContain('<bdi dir="ltr">4500012345 · 00010</bdi>')
    expect(inbound).toMatch(/data-cc-supply-slip="S1001".*⁨3.0⁩ days/)
    // The cards, each figure in its words.
    expect(html).toMatch(/data-cc-supply-card="pushes".*Sold through.*62.0%/)
    expect(html).toMatch(/data-cc-supply-card="urgent".*Waiting for an answer today.*>5</)
  })

  it('the owed value is labelled as at retail price', () => {
    const owed = sectionOf(draw(), 'owed')
    expect(en.supply.owed.value).toBe('Value at retail price')
    expect(owed).toMatch(/data-cc-supply-owed="value"><dt[^>]*>Value at retail price<\/dt>/)
    expect(owed).toContain(en.supply.owed.head.value)
    expect(en.supply.owed.note).toContain('retail price')
    expect(ar.supply.owed.value).toContain('سعر التجزئة')
    expect(owedFixture().valueBasis).toBe('retail')
  })

  it('a section whose answer says not available shows the sentence, naming nothing technical, and no empty table', () => {
    const room = fullRoomFixture()
    const off = <T extends object>(section: T, needsSwitch: string) => ({ ...section, available: false, needsSwitch })
    room.owed = { ...off(owedFixture(), 'DemandPlanning:OutcomeNight'), warehouses: [], regions: [], categories: [], items: [] }
    room.shortages = { ...off(shortagesFixture(), 'DemandPlanning:SupplyAhead:Projection'), warehouses: [] }
    room.inbound = {
      ...off(inboundFixture(), 'DemandPlanning:SupplyAhead:Inbound'),
      warehouses: [],
      late: [],
      slipped: { available: false, needsSwitch: 'DemandPlanning:SupplyAhead:LeadTimes', enoughHistory: false, week: '', suppliers: [] },
    }
    const html = draw({ room })
    for (const [key, sentence] of [
      ['owed', en.supply.owed.notAvailable],
      ['shortages', en.supply.shortages.notAvailable],
      ['inbound', en.supply.inbound.notAvailable],
    ] as const) {
      const section = sectionOf(html, key)
      expect(section).toContain(`data-cc-supply-na="${key}"`)
      expect(section).toContain(sentence)
      expect(section).not.toContain('<table')
    }
    expect(sectionOf(html, 'inbound')).toContain(en.supply.slipped.notAvailable)
    // The switch key the server names is for the administrator, never on the page.
    expect(html).not.toContain('DemandPlanning:')
    expect(html).not.toMatch(/OutcomeNight|SupplyAhead/)
    // Owed without the promise: no share, the words say the dates are not available.
    const noPromise = fullRoomFixture()
    noPromise.owed = { ...owedFixture(), expectedAvailable: false, expectedNeedsSwitch: 'DemandPlanning:Promise' }
    const owed = sectionOf(draw({ room: noPromise }), 'owed')
    expect(owed).toContain(en.supply.owed.expectedOffNote)
    expect(owed).not.toContain('40.0%')
    expect(owed).not.toContain('DemandPlanning:')
  })

  it('slipped suppliers say "not enough history yet" until an earlier week is stored', () => {
    const room = fullRoomFixture()
    room.inbound = { ...inboundFixture(), slipped: { ...inboundFixture().slipped, enoughHistory: false, suppliers: [] } }
    const inbound = sectionOf(draw({ room }), 'inbound')
    expect(inbound).toContain('data-cc-supply-slipped-history')
    expect(inbound).toContain('Not enough history yet.')
    expect(inbound).not.toContain('data-cc-supply-slip=')
    expect(sectionOf(draw({ room, url: `${SUPPLY_PATH}?lang=ar` }), 'inbound')).toContain(ar.supply.slipped.notEnoughHistory)
  })

  it('a card the route does not return is not drawn', () => {
    const room = { ...fullRoomFixture(), cards: cardsFixture().filter((c) => c.key === 'pushes') }
    const html = draw({ room })
    expect(html).toContain('data-cc-supply-card="pushes"')
    expect(html).not.toContain('data-cc-supply-card="transfers"')
    expect(html).not.toContain('data-cc-supply-card="urgent"')
    expect(html).not.toContain(en.supply.card.transfers.title)
    // No card at all: no card area.
    expect(draw({ room: { ...fullRoomFixture(), cards: [] } })).not.toContain('data-cc-supply-cards')
    // A key the page does not know is not drawn; the order is the page's, whatever the server's.
    expect(cardsToDraw({ band: null, cards: [{ key: 'forecast', figures: { x: 1 } }, ...cardsFixture().reverse()] }).map((c) => c.key)).toEqual([
      'transfers',
      'pushes',
      'urgent',
    ])
    expect(cardsToDraw({ band: null, cards: [{ key: 'urgent', figures: {} }] })).toEqual([])
  })

  it('a link to a demand-planning page is absent without that page grant', () => {
    const withGrant = draw()
    for (const href of [
      dpHref('unmet'),
      dpHref('shortages', { warehouse: 'DR01' }),
      dpHref('projection', { warehouse: 'DR01', item: '100234', location: '0001' }),
      dpHref('inbound', { warehouse: 'DR01' }),
      dpHref('suppliers', { warehouse: 'DR01' }),
    ])
      expect(withGrant).toContain(`href="${href.replace(/&/g, '&amp;')}"`)
    expect(dpHref('projection', { warehouse: 'DR01', item: '100234', location: '0001' })).toBe('/demand-planning/projection?warehouse=DR01&item=100234&location=0001')
    const without = draw({ screens: ['Analytics:03'] })
    expect(without).not.toContain('href="/demand-planning')
    expect(without).not.toContain('data-cc-supply-dp')
    // The figures are still there, as plain text.
    expect(sectionOf(without, 'owed')).toMatch(/data-cc-supply-owed="units".*4,200/)
    expect(sectionOf(without, 'inbound')).toContain('data-cc-supply-inbound-of="DR01"')
  })

  it('a restricted reader gets the owed section only', () => {
    // Even were the server to send them, a restricted reader gets no shortages, no inbound and no card.
    const room: CcSupplyRoom = { ...fullRoomFixture(), band: SUPPLY_BAND, owed: { ...owedFixture(), warehouses: [] } }
    expect(sectionsOf(room)).toEqual({ owed: true, shortages: false, inbound: false })
    const html = draw({ room })
    sectionOf(html, 'owed')
    expect(html).not.toContain('data-cc-supply-section="shortages"')
    expect(html).not.toContain('data-cc-supply-section="inbound"')
    expect(html).not.toContain('data-cc-supply-card')
    // Their owed has no warehouse table (the server sends none: a warehouse has no store).
    expect(sectionOf(html, 'owed')).not.toContain('data-cc-supply-owed-by="warehouse"')
    expect(sectionOf(html, 'owed')).toContain('data-cc-supply-owed-by="region"')
    // As the server sends it: shortages and inbound null.
    expect(draw({ room: { ...room, shortages: null, inbound: null, cards: [] } })).not.toMatch(/data-cc-supply-section="(shortages|inbound)"/)
  })

  it('words standing in for a figure are isolated as words, never as a left-to-right number (bidi.md)', () => {
    const room = fullRoomFixture()
    const unjudged = { ...room.chain!, linesShare: null, unitsShare: null, last28Days: null }
    room.chain = unjudged
    room.regions = [{ ...unjudged, key: 'Center' }]
    const owed = room.owed!
    owed.regions = [...owed.regions, { key: 'East', lines: 0, units: 0, value: 0, expectedLines: 0, expectedUnits: 0, expectedShare: null }]
    for (const url of [SUPPLY_PATH, `${SUPPLY_PATH}?lang=ar`]) {
      const words = url.endsWith('ar') ? ar : en
      const html = draw({ room, url })
      // The tile, its figures and the region table: "nothing judged" in its own direction.
      expect(html).toContain(`<bdi>${words.supply.notJudged}</bdi>`)
      expect(html).not.toContain(`<bdi dir="ltr">${words.supply.notJudged}</bdi>`)
      // A figure with nothing owed: the words, as words; the numbers beside it stay machine values.
      expect(sectionOf(html, 'owed')).toContain(`<bdi>${words.supply.owed.nothingOwed}</bdi>`)
      expect(html).not.toContain(`<bdi dir="ltr">${words.supply.owed.nothingOwed}</bdi>`)
      if (words === en) expect(sectionOf(html, 'owed')).toMatch(/<bdi dir="ltr">\d[\d.,]*%<\/bdi>/)
    }
    // Expected dates switched off: the words, isolated as words, in the total and every row.
    const off = fullRoomFixture()
    off.owed = { ...off.owed!, expectedAvailable: false }
    const html = draw({ room: off })
    expect(sectionOf(html, 'owed')).toContain(`<bdi>${en.supply.owed.expectedOff}</bdi>`)
    expect(html).not.toContain(`<bdi dir="ltr">${en.supply.owed.expectedOff}</bdi>`)
  })

  it('Arabic and English, right to left', () => {
    const html = draw({ url: `${SUPPLY_PATH}?lang=ar` })
    expect(html).toMatch(/^<div dir="rtl" lang="ar"/)
    expect(html).toContain(ar.supply.title)
    expect(ar.supply.title).toBe('التوريد')
    for (const heading of [ar.supply.owed.title, ar.supply.shortages.title, ar.supply.inbound.title, ar.supply.slipped.title, ar.supply.card.transfers.title])
      expect(html).toContain(heading)
    for (const word of [en.supply.owed.title, en.supply.shortages.title, en.supply.slipped.title, en.supply.card.transfers.title, 'No delivery expected'])
      expect(html).not.toContain(word)
    // Machine values stay isolated left to right inside the right-to-left page.
    expect(html).toContain('<bdi dir="ltr">DR01</bdi>')
    expect(html).toContain('<bdi dir="ltr">2026-12-08</bdi>')
    const english = draw()
    expect(english).toMatch(/^<div dir="ltr" lang="en"/)
    expect(english).toContain(en.supply.title)
    expect(en.supply.title).toBe('Supply')
  })

  it('no hard-coded text: every key the sections write is in both locale files', () => {
    const source = readFileSync(new URL('./SupplySections.tsx', import.meta.url), 'utf-8')
    const keys = [...source.matchAll(/t\('([\w.]+)'/g)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(60)
    for (const key of new Set(keys)) for (const locale of [en, ar]) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
    // The keys built from data: the owed tables' subjects and the cards' titles and figures.
    for (const by of ['warehouse', 'region', 'category'])
      for (const k of [`supply.owed.by.${by}`, `supply.owed.caption.${by}`, `supply.owed.head.${by}`]) for (const locale of [en, ar]) expect(hasLocaleKey(locale, k), k).toBe(true)
    for (const card of cardsToDraw({ band: null, cards: cardsFixture() }))
      for (const k of [`supply.card.${card.key}.title`, ...card.figures.map((f) => `supply.card.${card.key}.${f.name}`)])
        for (const locale of [en, ar]) expect(hasLocaleKey(locale, k), k).toBe(true)
    // No text between tags in the sections' JSX: every word is a `t()`.
    expect(source).not.toMatch(/>\s*[A-Za-z][A-Za-z ,.'-]{2,}\s*</)
  })
})

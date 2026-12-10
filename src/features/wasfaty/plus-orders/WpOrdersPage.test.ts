/**
 * Oms 1071 (BackOffice spec 5048, doors 5049 `POST WasfatyWeb/WpOrders/Search|Detail`) — the Wasfaty+ order console:
 * one box finds an order by its order no, order id, erx reference or national id, and an order opens with its header,
 * lines and trade drugs. The term never rides in a URL, and the national id is only ever shown masked.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWpOrderDetail, readWpOrderSearchResult, WP_ORDER_SEARCH_KINDS } from '@/core/models/wasfaty-plus-orders'
import { stripIsolates } from '@/core/util/bidi'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-plus-orders.json'
import ar from '@/locales/ar/wasfaty-plus-orders.json'
import { wpOrderDetailKey, wpOrdersApi } from './api'
import { DETAIL_WIRE, FULL_NATIONAL_ID, MASKED_NATIONAL_ID, NOTHING_WIRE, SEARCH_WIRE } from './wp-order-fixtures'
import WpOrderMatches from './WpOrderMatches'
import WpOrdersPage from './WpOrdersPage'
import WpOrderView from './WpOrderView'

const GRANT = ['WasfatyPlusOrders:03']
const bundles = { 'wasfaty-plus-orders': { en, ar } }
const ORDER_ID = DETAIL_WIRE.orderId

/** One order's view, its detail already read into the cache. */
const drawOrder = (lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WpOrderView, { orderId: ORDER_ID, onClose: () => {} }), bundles, {
    client: seededWasfaty(GRANT, [[wpOrderDetailKey(ORDER_ID), readWpOrderDetail(DETAIL_WIRE)]]),
    lng,
  })

/** The matches of a search, as the page lists them. */
const drawMatches = (wire: unknown, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WpOrderMatches, { term: NATIONAL_ID, result: readWpOrderSearchResult(wire), openId: null, onOpen: () => {} }), bundles, { lng })

/** The markup of one `data-<attr>="<id>"` element up to the next sibling of its kind. */
const part = (html: string, attr: string, id: string) => new RegExp(`data-${attr}="${id}"[^]*?(?=data-${attr}=|$)`).exec(html)?.[0] ?? ''

const NATIONAL_ID = FULL_NATIONAL_ID

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

afterEach(() => vi.unstubAllGlobals())

describe('the Wasfaty+ order console (oms 1071)', () => {
  it('WpOrders_SearchTerm_NeverInTheUrl', async () => {
    const fetchStub = okFetch({ searchedBy: ['OrderNo', 'OrderId', 'ErxReference', 'NationalId'], orders: [], isTruncated: false })
    vi.stubGlobal('fetch', fetchStub)

    const result = await wpOrdersApi.search(` ${NATIONAL_ID} `)
    expect(result.orders).toEqual([])

    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/WpOrders\/Search$/)
    expect(url).not.toContain(NATIONAL_ID)
    expect(url).not.toContain('?')
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ term: NATIONAL_ID })

    // The detail's order id (base64, may carry `/ + =`) rides in the body too.
    fetchStub.mockClear()
    fetchStub.mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers(),
      json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data: { orderId: 'ab/c+d=', lines: [] } }),
    } as unknown as Response)
    await wpOrdersApi.detail('ab/c+d=')
    const [detailUrl, detailInit] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(detailUrl).toMatch(/WasfatyWeb\/WpOrders\/Detail$/)
    expect(detailInit.method).toBe('POST')
    expect(JSON.parse(String(detailInit.body))).toEqual({ orderId: 'ab/c+d=' })
  })

  it('WpOrders_Detail_ShowsLinesAndSelectedTradeDrug', () => {
    const html = drawOrder()
    expect(html).toMatch(/data-wp-order="T3JkZXIvMjAy\+Nw=="/)

    // the header: the order no, the store and branch, delivery with its slot, the status, the stamps reached
    const header = part(html, 'section', 'header')
    expect(header).toContain('WP-100772')
    expect(header).toContain('P101')
    expect(header).toContain('LIC-55021')
    expect(header).toContain(en.header.delivery)
    expect(header).toContain('15:00–18:00')
    expect(header).toContain('Allocated')
    expect(header).toMatch(/data-stamp="allocatedTime"[^]*2026-12-08 14:06/)
    expect(header).toMatch(/data-stamp="authResponseReceivedTime"[^]*2026-12-08 14:20/)
    expect(header).not.toContain('data-stamp="cancellationTime"')

    // each line, with its trade drugs; the selected one is marked
    const line1 = part(html, 'line', 'ACT-1')
    expect(line1).toContain('GEN-METF-500')
    expect(line1).toContain('One tablet twice daily')
    expect([...line1.matchAll(/data-trade="([^"]+)"/g)].map((m) => m[1])).toEqual(['TD-METF', 'TD-GLUCO'])
    expect([...line1.matchAll(/data-trade="([^"]+)" data-selected="true"/g)].map((m) => m[1])).toEqual(['TD-GLUCO'])
    expect(part(line1, 'trade', 'TD-GLUCO')).toMatch(/Glucophage 500[^]*100201[^]*14[^]*18\.50/)
    expect(part(line1, 'trade', 'TD-GLUCO')).toContain(en.lines.selected)
    expect(part(line1, 'trade', 'TD-METF')).not.toContain(en.lines.selected)

    // a rejected line says why, and that it was offered nothing
    const line2 = part(html, 'line', 'ACT-2')
    expect(line2).toContain('Rejected')
    expect(line2).toContain('Not covered by the payer')
    expect(line2).not.toContain('data-trade=')
    expect(line2).toContain(en.lines.noTradeDrugs)
  })

  it('draws in Arabic with the same structure', () => {
    const html = drawOrder('ar')
    expect(html).toContain(ar.lines.title)
    expect(html).toMatch(/data-trade="TD-GLUCO" data-selected="true"/)
  })

  it('WpOrders_NationalId_Masked', () => {
    // The order: the masked id shows, the full one never — even from an answer that (wrongly) carried it.
    expect(readWpOrderDetail(DETAIL_WIRE)).not.toHaveProperty('nationalId')
    const order = drawOrder()
    expect(part(order, 'section', 'patient')).toMatch(/data-masked-national-id=""[^]*1•••••6789/)
    expect(part(order, 'section', 'patient')).toContain('Sara Al-Qahtani')
    expect(order).not.toContain(FULL_NATIONAL_ID)

    // The matches of a search BY the national id: finding an order is not a reveal (story 27).
    const leaked = { ...SEARCH_WIRE, orders: SEARCH_WIRE.orders.map((o) => ({ ...o, nationalId: FULL_NATIONAL_ID })) }
    const list = drawMatches(leaked)
    expect([...list.matchAll(/data-match="([^"]+)"/g)].map((m) => m[1])).toEqual(['T3JkZXIvMjAy+Nw==', 'T3JkZXIvMTk5'])
    expect(list.split(MASKED_NATIONAL_ID).length - 1).toBe(2)
    expect(list).not.toContain(FULL_NATIONAL_ID)
  })

  it('"no order found" names the kinds of number searched', () => {
    const html = drawMatches(NOTHING_WIRE)
    expect(html).toMatch(/data-find-state="nothingFound"/)
    expect(html).toMatch(/No order found\. Searched by order no, order id, erx reference,? or national id\./)
    expect(drawMatches(NOTHING_WIRE, 'ar')).toContain(ar.kind.NationalId)
  })

  it('WpOrders_SearchKinds: each match says which kind of number it matched by', () => {
    // One row per kind, and one matched by two: each row names its own kinds, in both languages.
    const row = SEARCH_WIRE.orders[0]
    const byKind = [...WP_ORDER_SEARCH_KINDS.map((k) => [k]), ['OrderNo', 'ErxReference']].map((matchedBy, i) => ({ ...row, orderId: `ID-${i}`, matchedBy }))
    const wire = { ...SEARCH_WIRE, orders: byKind }
    const html = drawMatches(wire)
    expect(html).toContain(en.matches.matchedBy)
    WP_ORDER_SEARCH_KINDS.forEach((k, i) => {
      const cells = part(html, 'match', `ID-${i}`)
      expect([k, cells.includes(en.kind[k])]).toEqual([k, true])
      for (const other of WP_ORDER_SEARCH_KINDS.filter((o) => o !== k)) expect([k, other, cells.includes(`>${en.kind[other]}<`)]).toEqual([k, other, false])
    })
    expect(part(html, 'match', 'ID-4')).toMatch(/order no and erx reference/)
    const htmlAr = drawMatches(wire, 'ar')
    WP_ORDER_SEARCH_KINDS.forEach((k, i) => expect([k, part(htmlAr, 'match', `ID-${i}`).includes(ar.kind[k])]).toEqual([k, true]))
  })

  it('several matches list newest first, as the server sends them, with their count', () => {
    const html = drawMatches(SEARCH_WIRE)
    expect(html).toMatch(/data-find-state="found"/)
    expect(html.indexOf('WP-100772')).toBeLessThan(html.indexOf('WP-100501'))
    expect(stripIsolates(html)).toContain('2 orders, newest first')
  })

  it('the page opens on the search box with nothing in the address to read', () => {
    const html = drawWasfaty(createElement(WpOrdersPage), bundles, { client: seededWasfaty(GRANT), url: `/?term=${NATIONAL_ID}` })
    expect(html).toContain('data-testid="wp-orders-search"')
    expect(html).toMatch(/data-find-state="idle"/)
    // A term pasted into the address is NOT read: the search starts only from the box.
    expect(html).not.toContain(NATIONAL_ID)
  })

  it('🚩 without the grant: the denial, no search', () => {
    const html = drawWasfaty(createElement(WpOrdersPage), bundles, { client: seededWasfaty(['WasfatyErxList:03']) })
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('wp-orders-search')
  })
})

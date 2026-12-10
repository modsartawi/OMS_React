/**
 * Oms 1073 (BackOffice spec 5048, doors 5052 `POST WasfatyWeb/WpOrders/Reveal` and 5053 `POST WasfatyWeb/WpOrders/List`)
 * — the patient's details only on request, logged and not kept; and a store's orders by date range and status.
 */
import { createElement } from 'react'
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWpOrderDetail, readWpOrderListResult, readWpPatientDetails } from '@/core/models/wasfaty-plus-orders'
import { stripIsolates } from '@/core/util/bidi'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-plus-orders.json'
import ar from '@/locales/ar/wasfaty-plus-orders.json'
import { wpOrderDetailKey, wpOrderListQuery, wpOrdersApi, wpPatientReveal } from './api'
import { DETAIL_WIRE, FULL_NATIONAL_ID, LIST_WIRE, REVEAL_WIRE } from './wp-order-fixtures'
import { storeListProblem } from './store-list'
import { WpOrderStoreListForm, WpOrderStoreListPage } from './WpOrderStoreList'
import { RevealedPatient } from './WpPatientReveal'
import WpOrderView from './WpOrderView'

const GRANT = ['WasfatyPlusOrders:03']
const bundles = { 'wasfaty-plus-orders': { en, ar } }
const ORDER_ID = DETAIL_WIRE.orderId

const drawOrder = (lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WpOrderView, { orderId: ORDER_ID, onClose: () => {} }), bundles, {
    client: seededWasfaty(GRANT, [[wpOrderDetailKey(ORDER_ID), readWpOrderDetail(DETAIL_WIRE)]]),
    lng,
  })

/** The markup of one `data-<attr>="<id>"` element up to the next sibling of its kind. */
const part = (html: string, attr: string, id: string) => new RegExp(`data-${attr}="${id}"[^]*?(?=data-${attr}=|$)`).exec(html)?.[0] ?? ''

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

/** What only the reveal may show. */
const FULL_FIELDS = [FULL_NATIONAL_ID, '1988-04-17', 'O+', '6904 Anas Ibn Malik', 'Al Malqa', '24.774265']

afterEach(() => vi.unstubAllGlobals())

describe('the patient reveal and the store list (oms 1073)', () => {
  it('WpOrders_Reveal_ShowsFullFields_OnlyAfterClick', async () => {
    // Before the click: the button says the reveal is logged; none of the full fields shows.
    const before = part(drawOrder(), 'section', 'patient')
    expect(before).toMatch(/data-reveal-patient=""/)
    expect(before).toContain(en.reveal.show)
    expect(before).toContain(en.reveal.logged)
    for (const v of FULL_FIELDS) expect([v, before.includes(v)]).toEqual([v, false])
    expect(part(drawOrder('ar'), 'section', 'patient')).toContain(ar.reveal.show)

    // The click: one POST, the order id in the body only.
    const fetchStub = okFetch(REVEAL_WIRE)
    vi.stubGlobal('fetch', fetchStub)
    const client = new QueryClient()
    const observer = new MutationObserver(client, wpPatientReveal(ORDER_ID))
    const unsubscribe = observer.subscribe(() => {})
    const details = await observer.mutate()
    expect(fetchStub).toHaveBeenCalledTimes(1)
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/WpOrders\/Reveal$/)
    expect(url).not.toContain(ORDER_ID)
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ orderId: ORDER_ID })

    // After it: every full field, machine values isolated LTR, the address in its own direction, a map link.
    const after = drawWasfaty(createElement(RevealedPatient, { details }), bundles)
    for (const v of FULL_FIELDS) expect([v, after.includes(v)]).toEqual([v, true])
    expect(after).toMatch(/data-revealed-national-id=""><bdi dir="ltr">1023456789<\/bdi>/)
    expect(after).toMatch(/<bdi dir="ltr">1988-04-17<\/bdi>/)
    expect(after).toMatch(/<bdi dir="ltr">24\.774265 · 46\.738586<\/bdi>/)
    expect(after).toMatch(/<bdi>6904 Anas Ibn Malik · Building 3 · Al Malqa · Riyadh<\/bdi>/)
    expect(after).toMatch(/href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=24\.774265,46\.738586"/)
    expect(after).toContain(en.reveal.revealedAt)

    // Not kept: no query holds it, and leaving the order drops the reveal at once.
    expect(client.getQueryCache().getAll()).toEqual([])
    unsubscribe()
    await new Promise((r) => setTimeout(r, 0))
    expect(client.getMutationCache().getAll()).toEqual([])
  })

  it('a date of birth shows as its day, and an unset one shows no row', () => {
    const drawDob = (dateOfBirth: string) =>
      drawWasfaty(createElement(RevealedPatient, { details: readWpPatientDetails({ ...REVEAL_WIRE, dateOfBirth }) }), bundles)

    // The column is a string: a day, or a day with a midnight time.
    expect(drawDob('1988-04-17T00:00:00')).toMatch(/<bdi dir="ltr">1988-04-17<\/bdi>/)
    expect(drawDob('1988-04-17T00:00:00')).not.toContain('T00:00')
    // Unset: the .NET default, or the zero the new-order mapper writes for a missing one. No row, no year 1.
    for (const unset of ['0001-01-01T00:00:00', '0001-01-01', '0', '']) {
      const html = drawDob(unset)
      expect([unset, html.includes(en.reveal.dateOfBirth)]).toEqual([unset, false])
      expect(html).not.toContain('0001')
    }
  })

  it('the delivery date shows as its day, and an unset one shows no row', () => {
    const drawWith = (deliveryDate: string) =>
      part(
        drawWasfaty(createElement(WpOrderView, { orderId: ORDER_ID, onClose: () => {} }), bundles, {
          client: seededWasfaty(GRANT, [[wpOrderDetailKey(ORDER_ID), readWpOrderDetail({ ...DETAIL_WIRE, deliveryDate })]]),
        }),
        'section',
        'header',
      )
    expect(drawWith('2026-12-09')).toMatch(/<bdi dir="ltr">2026-12-09<\/bdi>/)
    expect(drawWith('2026-12-09T00:00:00')).toMatch(/<bdi dir="ltr">2026-12-09<\/bdi>/)
    expect(drawWith('2026-12-09T00:00:00')).not.toContain('T00:00')
    for (const unset of ['0001-01-01T00:00:00', '']) {
      const header = drawWith(unset)
      expect([unset, header.includes(en.header.deliveryDate)]).toEqual([unset, false])
      expect(header).not.toContain('0001')
    }
  })

  it('WpOrders_StoreList_FiltersAndOpensAnOrder', async () => {
    // The filter rule, before any call: a store, and a range of at most 31 days, both ends counted.
    const filter = { store: 'P101', from: '2026-11-01', to: '2026-12-01', status: '' as const }
    expect(storeListProblem(filter)).toBeNull()
    expect(storeListProblem({ ...filter, store: ' ' })).toBe('storeRequired')
    expect(storeListProblem({ ...filter, to: '2026-12-02' })).toBe('tooLong')
    expect(storeListProblem({ ...filter, to: '2026-10-31' })).toBe('reversed')

    // The door: POST with the filter and the page in the body.
    const fetchStub = okFetch(LIST_WIRE)
    vi.stubGlobal('fetch', fetchStub)
    const page = await wpOrdersApi.list({ ...filter, store: ' p101 ', status: 'pickedUp' }, 2)
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/WpOrders\/List$/)
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toEqual({ storeCode: 'P101', fromDate: '2026-11-01', toDate: '2026-12-01', status: 'pickedUp', page: 2, pageSize: 50 })
    expect(page.orders.map((o) => o.orderId)).toEqual(['T3JkZXIvMjAy+Nw==', 'T3JkZXIvMTk5'])
    expect(page.totalCount).toBe(52)

    // The form: a store, the range, and the statuses — every one first, then the six the door filters by.
    const form = drawWasfaty(createElement(WpOrderStoreListForm, { initial: filter, busy: false, onList: () => {} }), bundles)
    expect([...form.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1])).toEqual(['', 'new', 'allocated', 'submitted', 'pickedUp', 'cancelled', 'active'])
    for (const s of ['new', 'allocated', 'submitted', 'pickedUp', 'cancelled', 'active'] as const) expect(form).toContain(en.storeList.status[s])
    expect(form).toContain(en.storeList.status.all)
    expect(form).toMatch(/type="date"/)
    const formAr = drawWasfaty(createElement(WpOrderStoreListForm, { initial: filter, busy: false, onList: () => {} }), bundles, { lng: 'ar' })
    expect(formAr).toContain(ar.storeList.status.active)

    // A page: newest first as sent, each row opens its order, the opened one marked; the pager pages the total.
    const list = drawWasfaty(createElement(WpOrderStoreListPage, { page, filter, openId: 'T3JkZXIvMTk5', onOpen: () => {}, onPage: () => {}, busy: false }), bundles)
    expect([...list.matchAll(/data-open-order="([^"]+)"/g)].map((m) => m[1])).toEqual(['T3JkZXIvMjAy+Nw==', 'T3JkZXIvMTk5'])
    expect(list).toMatch(/aria-pressed="true" data-open-order="T3JkZXIvMTk5"/)
    expect(list).not.toContain(FULL_NATIONAL_ID)
    expect(list).toMatch(/data-pager/)
  })

  it('turning a page keeps the last page on screen, its pager busy, until the next one comes', async () => {
    vi.stubGlobal('fetch', okFetch(LIST_WIRE))
    const filter = { store: 'P101', from: '2026-11-01', to: '2026-12-01', status: '' as const }
    const client = new QueryClient()
    const observer = new QueryObserver(client, wpOrderListQuery({ filter, page: 1 }))
    const unsubscribe = observer.subscribe(() => {})
    await observer.refetch()

    observer.setOptions(wpOrderListQuery({ filter, page: 2 }))
    const turning = observer.getCurrentResult()
    expect(turning.data?.orders.map((o) => o.orderId)).toEqual(['T3JkZXIvMjAy+Nw==', 'T3JkZXIvMTk5'])
    expect(turning.isPlaceholderData).toBe(true)
    expect(turning.isFetching).toBe(true)

    // Another filter is another list: the last store's page is not shown as this one's.
    observer.setOptions(wpOrderListQuery({ filter: { ...filter, store: 'P204' }, page: 1 }))
    expect(observer.getCurrentResult().data).toBeUndefined()
    unsubscribe()
  })

  it('an answer missing its page or its page size pages by what was asked', () => {
    const asked = { page: 3, pageSize: 50 }
    expect(readWpOrderListResult({ ...LIST_WIRE, page: undefined, pageSize: 0 }, asked)).toMatchObject({ page: 3, pageSize: 50 })
    expect(readWpOrderListResult({ ...LIST_WIRE, page: -1, pageSize: null }, asked)).toMatchObject({ page: 3, pageSize: 50 })
    // An answer that says is believed.
    expect(readWpOrderListResult(LIST_WIRE, asked)).toMatchObject({ page: 2, pageSize: 50 })
  })

  it('a store list that finds nothing names the store and the days it searched, so a typo shows', () => {
    const filter = { store: 'P1O1', from: '2026-11-01', to: '2026-12-01', status: '' as const }
    const empty = readWpOrderListResult({ ...LIST_WIRE, orders: [], totalCount: 0, page: 1 }, { page: 1, pageSize: 50 })
    const draw = (lng: 'en' | 'ar') =>
      stripIsolates(drawWasfaty(createElement(WpOrderStoreListPage, { page: empty, filter, openId: null, onOpen: () => {}, onPage: () => {}, busy: false }), bundles, { lng }))
    const html = draw('en')
    expect(html).toMatch(/data-list-state="none"/)
    expect(html).toContain('No order in store P1O1 was created from 2026-11-01 to 2026-12-01.')
    const htmlAr = draw('ar')
    for (const v of ['P1O1', '2026-11-01', '2026-12-01']) expect([v, htmlAr.includes(v)]).toEqual([v, true])
  })
})

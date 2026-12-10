/**
 * Oms 1073 (BackOffice spec 5048, doors 5052 `POST WasfatyWeb/WpOrders/Reveal` and 5053 `POST WasfatyWeb/WpOrders/List`)
 * — the patient's details only on request, logged and not kept; and a store's orders by date range and status.
 */
import { createElement } from 'react'
import { MutationObserver, QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWpOrderDetail } from '@/core/models/wasfaty-plus-orders'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-plus-orders.json'
import ar from '@/locales/ar/wasfaty-plus-orders.json'
import { wpOrderDetailKey, wpOrdersApi, wpPatientReveal } from './api'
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
    const list = drawWasfaty(createElement(WpOrderStoreListPage, { page, openId: 'T3JkZXIvMTk5', onOpen: () => {}, onPage: () => {}, busy: false }), bundles)
    expect([...list.matchAll(/data-open-order="([^"]+)"/g)].map((m) => m[1])).toEqual(['T3JkZXIvMjAy+Nw==', 'T3JkZXIvMTk5'])
    expect(list).toMatch(/aria-pressed="true" data-open-order="T3JkZXIvMTk5"/)
    expect(list).not.toContain(FULL_NATIONAL_ID)
    expect(list).toMatch(/data-pager/)
  })
})

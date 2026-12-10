/**
 * Oms 1072 (BackOffice spec 5048, doors 5050 `Detail.timeline` + `POST WasfatyWeb/WpOrders/Processing` and 5051
 * `POST WasfatyWeb/WpOrders/LiveCheck`) — what happened to a Wasfaty+ order: one timeline in time order, its processing
 * on demand, and a live check with Wasfaty+ that flags a mismatch and keeps "did not answer" apart from "no such order".
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readWpOrderDetail } from '@/core/models/wasfaty-plus-orders'
import { stripIsolates } from '@/core/util/bidi'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-plus-orders.json'
import ar from '@/locales/ar/wasfaty-plus-orders.json'
import { wpOrderDetailKey, wpOrderLiveCheckKey, wpOrderProcessingKey, wpOrdersApi } from './api'
import { readWpLiveCheck, readWpOrderProcessing } from '@/core/models/wasfaty-plus-order-activity'
import { DETAIL_WITH_TIMELINE_WIRE, LIVE_DID_NOT_ANSWER_WIRE, LIVE_MISMATCH_WIRE, LIVE_NO_SUCH_ORDER_WIRE, PROCESSING_WIRE } from './wp-order-activity-fixtures'
import WpOrderView from './WpOrderView'

const GRANT = ['WasfatyPlusOrders:03']
const bundles = { 'wasfaty-plus-orders': { en, ar } }
const ORDER_ID = DETAIL_WITH_TIMELINE_WIRE.orderId

/** One order's view, its reads already in the cache. */
const drawOrder = (entries: [readonly unknown[], unknown][] = [], lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(createElement(WpOrderView, { orderId: ORDER_ID, onClose: () => {} }), bundles, {
    client: seededWasfaty(GRANT, [[wpOrderDetailKey(ORDER_ID), readWpOrderDetail(DETAIL_WITH_TIMELINE_WIRE)], ...entries]),
    lng,
  })

/** The markup of one `data-<attr>="<id>"` element up to the next sibling of its kind. */
const part = (html: string, attr: string, id: string) => new RegExp(`data-${attr}="${id}"[^]*?(?=data-${attr}=|$)`).exec(html)?.[0] ?? ''

afterEach(() => vi.unstubAllGlobals())

describe('what happened to a Wasfaty+ order (oms 1072)', () => {
  it('WpOrders_Timeline_InTimeOrder', () => {
    const html = drawOrder()
    const timeline = part(html, 'section', 'timeline')

    // One list, in time order, the untimed event last.
    expect([...timeline.matchAll(/data-event="([^"]+)"/g)].map((m) => m[1])).toEqual([
      'Created',
      'Allocated',
      'StatusUpdate',
      'AuthorizationResponse',
      'Invoiced',
      'StatusUpdate',
    ])
    const times = [...timeline.matchAll(/data-event-time="([^"]*)"/g)].map((m) => stripIsolates(m[1]))
    expect(times).toEqual(['2026-12-08 14:05', '2026-12-08 14:06', '2026-12-08 14:10', '2026-12-08 14:20', '2026-12-08 16:42', ''])

    // A failure reason and a rejection are shown in red.
    expect(timeline).toMatch(/class="[^"]*text-destructive[^"]*"[^>]*data-event-reason[^]*Branch licence expired/)
    expect(timeline).toMatch(/class="[^"]*text-destructive[^"]*"[^>]*data-event-rejection[^]*Not covered by the payer/)

    // The invoice links to the sale by its store and transaction number.
    expect(timeline).toContain('href="/reports/invoice?store=P101&amp;trx=P101-0091-008812"')

    // Each kind says what it was, in both languages.
    expect(timeline).toContain(en.timeline.kind.Invoiced)
    expect(part(drawOrder([], 'ar'), 'section', 'timeline')).toContain(ar.timeline.kind.Invoiced)
  })

  it('WpOrders_LiveCheck_FlagsMismatch', () => {
    const html = drawOrder([[wpOrderLiveCheckKey(ORDER_ID), readWpLiveCheck(LIVE_MISMATCH_WIRE)]])
    const live = part(html, 'section', 'live-check')

    // Their order status beside ours, the mismatch marked.
    expect(live).toMatch(/data-live-outcome="Answered"/)
    expect(live).toMatch(/data-live-order="mismatch"[^]*Allocated[^]*CANCELLED/)
    expect(live).toContain(en.liveCheck.hasMismatch)

    // Each line, ours beside theirs: the disagreeing one marked, the other not.
    expect(part(live, 'live-line', 'ACT-1')).toMatch(/^data-live-line="ACT-1" data-mismatch="true"[^]*Approved[^]*Rejected[^]*Quantity above limit/)
    expect(part(live, 'live-line', 'ACT-2').split('</tr>')[0]).not.toContain('data-mismatch')
    // An authorization of theirs for no line of ours is a mismatch too.
    expect(live).toMatch(/data-live-unmatched="TD-OTHER" data-mismatch="true"/)

    // And on the order itself: its status in the header, and the disagreeing line in the lines.
    expect(part(html, 'section', 'header')).toContain('data-live-mismatch')
    expect(part(html, 'line', 'ACT-1')).toContain('data-live-mismatch')
    expect(part(html, 'line', 'ACT-2')).not.toContain('data-live-mismatch')

    // Without a check, nothing is marked.
    expect(drawOrder()).not.toContain('data-live-mismatch')
  })

  it('WpOrders_LiveCheck_DidNotAnswer_DiffersFromNoSuchOrder', async () => {
    const drawLive = (wire: unknown, lng: 'en' | 'ar' = 'en') =>
      part(drawOrder([[wpOrderLiveCheckKey(ORDER_ID), readWpLiveCheck(wire)]], lng), 'section', 'live-check')

    // Did not answer: says so, with why, and that it says nothing about the order.
    const silent = drawLive(LIVE_DID_NOT_ANSWER_WIRE)
    expect(silent).toMatch(/data-live-outcome="DidNotAnswer"/)
    expect(silent).toContain(en.liveCheck.didNotAnswer)
    expect(silent).toMatch(/data-live-reason[^]*HTTP 503/)
    expect(silent).not.toContain(en.liveCheck.noSuchOrder)

    // No such order: Wasfaty+ answered, and holds none.
    const none = drawLive(LIVE_NO_SUCH_ORDER_WIRE)
    expect(none).toMatch(/data-live-outcome="NoSuchOrder"/)
    expect(none).toContain(en.liveCheck.noSuchOrder)
    expect(none).not.toContain(en.liveCheck.didNotAnswer)
    expect(none).not.toContain('data-live-reason')

    // Neither compares, so neither flags a mismatch; and the two read apart in Arabic too.
    for (const html of [silent, none]) expect(html).not.toContain('data-mismatch')
    expect(drawLive(LIVE_DID_NOT_ANSWER_WIRE, 'ar')).toContain(ar.liveCheck.didNotAnswer)
    expect(drawLive(LIVE_NO_SUCH_ORDER_WIRE, 'ar')).toContain(ar.liveCheck.noSuchOrder)

    // An outcome the page does not know says nothing about the order: never "no such order", never an answer.
    expect(readWpLiveCheck({ ...LIVE_MISMATCH_WIRE, outcome: 'Mystery' }).outcome).toBe('DidNotAnswer')

    // Both are a successful answer of the door (not an error), asked by the order id in the body.
    const fetchStub = vi.fn().mockResolvedValue({
      status: 200,
      ok: true,
      headers: new Headers(),
      json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data: LIVE_NO_SUCH_ORDER_WIRE }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchStub)
    expect((await wpOrdersApi.liveCheck(ORDER_ID)).outcome).toBe('NoSuchOrder')
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/WasfatyWeb\/WpOrders\/LiveCheck$/)
    expect(JSON.parse(String(init.body))).toEqual({ orderId: ORDER_ID })
  })

  it('the processing is read on demand, failed and stuck jobs first, each call with its status and duration', () => {
    // Not read with the order: a slow call log never slows the order (5048 R5).
    expect(part(drawOrder(), 'section', 'processing')).toContain('data-processing-run')
    expect(part(drawOrder(), 'section', 'processing')).not.toContain('data-outbox=')

    const html = part(drawOrder([[wpOrderProcessingKey(ORDER_ID), readWpOrderProcessing(PROCESSING_WIRE)]]), 'section', 'processing')
    expect([...html.matchAll(/data-outbox="([^"]+)"/g)].map((m) => m[1])).toEqual(['OB-2', 'OB-3', 'OB-4', 'OB-1'])
    expect(part(html, 'outbox', 'OB-2')).toMatch(/data-concern="failed"[^]*HTTP 503 from Wasfaty\+/)
    expect(part(html, 'outbox', 'OB-3')).toMatch(/data-concern="stuck"/)
    expect(part(html, 'outbox', 'OB-1')).not.toContain('data-concern')

    expect([...html.matchAll(/data-call="([^"]+)"/g)].map((m) => m[1])).toEqual(['UpdateOrderStatus', 'SubmitOrder'])
    expect(part(html, 'call', 'UpdateOrderStatus')).toMatch(/2026-12-08 14:10[^]*503[^]*20,011/)
  })
})

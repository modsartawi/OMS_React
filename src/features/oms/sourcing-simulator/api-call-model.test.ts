/**
 * The "Request and reply" tab: the channel's version of a run drops every field of the user's route (guide §3: each is
 * `ADVISE-403` there), keeps the cart and the pins, and a replay or a stored run has none.
 */
import { describe, expect, it } from 'vitest'
import type { AdviseCartRequest, AdvisePin, AdviseReply } from '@/core/models/sourcing-run'
import fixture from './advise-reply.fixture.json'
import { CHANNEL_ROUTE, USER_ROUTE_ONLY, channelCurl, channelReplyAsk, channelRequestOf, payloadText, replyParts, sendsField } from './api-call-model'
import type { RunAsk } from './replan-model'

const cart: AdviseCartRequest = {
  channel: 'IOS',
  lines: [
    { lineNo: 1, item: '100348', quantity: 2, unit: 'EA' },
    { lineNo: 2, item: '101683', quantity: 3, unit: 'EA' },
  ],
  customer: { point: { lat: 24.7, lng: 46.7 } },
  goodsTotal: 120,
  plannedFor: '2026-11-28 17:00:00',
  level: 'full',
  allPlans: true,
}
const pin: AdvisePin = { kind: 'NOT_STORE', store: 'P663' }
const ask: RunAsk = { cart, pins: [pin], weightSet: { name: 'Baseline', version: 1 } }

describe("the channel's version of the request", () => {
  it('keeps the cart and the pins, and leaves out every field of the user route', () => {
    const channel = channelRequestOf(ask)
    expect(channel).toEqual({
      channel: 'IOS',
      lines: cart.lines,
      customer: { point: { lat: 24.7, lng: 46.7 } },
      goodsTotal: 120,
      pins: [pin],
    })
    for (const field of USER_ROUTE_ONLY) expect(channel).not.toHaveProperty(field)
  })

  it('names the seven fields the guide lists as the user route only', () => {
    expect([...USER_ROUTE_ONLY].sort()).toEqual(
      ['allPlans', 'basedOnRun', 'level', 'orderNumber', 'plannedFor', 'weightSet', 'withCustomerPoint'].sort(),
    )
  })

  it('a replay has none: a channel has no OMS order number to send', () => {
    expect(channelRequestOf({ cart: { orderNumber: '1000123', level: 'full' }, pins: [], weightSet: null })).toBe('replay')
  })

  it('a stored run opened by its link has none: it was read, not asked', () => {
    expect(channelRequestOf(null)).toBe('stored')
  })
})

describe('the curl line', () => {
  it("calls the channel's route with the key header, and keeps the address and the key as placeholders", () => {
    const line = channelCurl({ channel: 'IOS', cartRef: "it's" })
    expect(line).toContain(`'{address}/${CHANNEL_ROUTE}'`)
    expect(line).toContain(`-H 'x-api-key: {your key}'`)
    expect(line).toContain(`-d '{"channel":"IOS","cartRef":"it'\\''s"}'`)
  })
})

describe("the reply's parts", () => {
  it('splits the reply by its top-level fields, in order, with each one whole', () => {
    const reply = fixture as unknown as AdviseReply
    const parts = replyParts(reply)
    expect(parts.map((p) => p.name)).toEqual(Object.keys(reply))
    for (const p of parts) expect(JSON.parse(p.text)).toEqual((reply as unknown as Record<string, unknown>)[p.name])
    const plans = parts.find((p) => p.name === 'plans')!
    expect(plans.count).toBe(reply.plans.length)
  })
})

describe("the channel's reply, asked of the server", () => {
  it('plans the run again on its held figures, at the plans-only level, on the candidate set, with the pins', () => {
    expect(channelReplyAsk('RUN1', [pin])).toEqual({ basedOnRun: 'RUN1', level: 'plans', pins: [pin] })
  })

  it('sends no weight set and no allPlans: the channel sends neither', () => {
    const ask = channelReplyAsk('RUN1', [])
    expect(ask).toEqual({ basedOnRun: 'RUN1', level: 'plans' })
    expect(ask).not.toHaveProperty('weightSet')
    expect(ask).not.toHaveProperty('allPlans')
  })
})

describe('which optional fields a request sends', () => {
  it('reads the nested ones', () => {
    const body = channelRequestOf(ask) as Record<string, unknown>
    expect(sendsField(body, 'goodsTotal')).toBe(true)
    expect(sendsField(body, 'pins')).toBe(true)
    expect(sendsField(body, 'customer.district')).toBe(false)
    expect(sendsField(body, 'lines[].namedStore')).toBe(false)
    expect(sendsField({ lines: [{ namedStore: 'P663' }] }, 'lines[].namedStore')).toBe(true)
    expect(sendsField(body, 'cartRef')).toBe(false)
  })
})

describe('the payload as an order payload reads', () => {
  it('puts one cart line a row and parses back to the same body', () => {
    const body = channelRequestOf(ask) as Record<string, unknown>
    const text = payloadText(body)
    expect(JSON.parse(text)).toEqual(body)
    expect(text.split('\n')).toContain('    { "lineNo": 1, "item": "100348", "quantity": 2, "unit": "EA" },')
    expect(text).toContain('  "customer": { "point": { "lat": 24.7, "lng": 46.7 } }')
  })
})

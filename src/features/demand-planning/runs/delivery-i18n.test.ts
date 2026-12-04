/**
 * oms 1021 — the Unmet demand page's delivery labels ship in English and Arabic (`demand-planning-runs`), every key the page
 * builds from data (a delivery state, a filter, an expected status) exists in both, and the expected date is worded as a
 * forecast: never a promise, never due. The two files mirroring each other is `i18n-keys.test.ts`'s.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { DELIVERY_STATES, LINE_FILTERS } from '@/core/models/demand-planning-delivery'

const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

function leaves(node: unknown): string[] {
  if (typeof node !== 'object' || node === null) return [String(node)]
  return Object.values(node).flatMap(leaves)
}

const KEYS = [
  ...DELIVERY_STATES.map((s) => `delivery.state.${s}`),
  'delivery.state.none',
  ...LINE_FILTERS.map((f) => `delivery.filter.${f}`),
  'delivery.filter.all',
  ...['on', 'onPo', 'none', 'notCovered', 'closed'].map((k) => `delivery.expected.${k}`),
  ...[
    'title',
    'day',
    'note',
    'night',
    'unmetTitle',
    'unmetNote',
    'failedTitle',
    'failed',
    'lines',
    'show',
    'linesOff',
    'more',
    'pickWarehouse',
  ].map((k) => `delivery.${k}`),
  ...[
    'warehouse',
    'sent',
    'awaiting',
    'issued',
    'received',
    'issuedShort',
    'notDelivered',
    'notFollowed',
    'undeliveredShare',
    'unmetLines',
    'notSent',
    'unmetUnits',
    'notSentUnits',
    'notDeliveredUnits',
    'shortUnits',
    'store',
    'item',
    'description',
    'qty',
    'outcome',
    'sapQty',
    'deliveryState',
    'issuedQty',
    'receivedQty',
    'expected',
    'expectedQty',
  ].map((c) => `delivery.col.${c}`),
]

describe('demand-planning-runs — the delivery keys exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every state, filter, expected sentence and column', (_, locale) => {
    for (const key of KEYS) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('the Arabic is Arabic, not the English copied over', () => {
    for (const key of [
      'delivery.title',
      'delivery.expected.on',
      'delivery.expected.none',
      'delivery.state.NotDelivered',
      'delivery.col.unmetLines',
    ])
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })

  it('the expected date reads "expected", never a promise or a due date', () => {
    expect(String(get(en, 'delivery.expected.on'))).toMatch(/expected/i)
    expect(String(get(en, 'delivery.col.expected'))).toMatch(/expected/i)
    expect(String(get(ar, 'delivery.expected.on'))).toMatch(/متوقع/)
    for (const text of leaves(get(en, 'delivery'))) expect(text).not.toMatch(/promis|\bdue\b|commit|guarantee/i)
    for (const text of leaves(get(ar, 'delivery'))) expect(text).not.toMatch(/وعد|موعد|مستحق|التزام|مضمون/)
  })

  it('a never-delivered line is named unmet beside the never-sent ones', () => {
    expect(String(get(en, 'delivery.unmetNote'))).toMatch(/never sent.*never delivered|never delivered.*never sent/i)
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the expected date and PO sit in <Trans> slots, each isolated by the cell, never fsi()', (_, locale) => {
    expect(String(get(locale, 'delivery.expected.on'))).toContain('<d>{{date}}</d>')
    expect(String(get(locale, 'delivery.expected.onPo'))).toContain('<d>{{date}}</d>')
    expect(String(get(locale, 'delivery.expected.onPo'))).toContain('<po>{{po}}</po>')
  })
})

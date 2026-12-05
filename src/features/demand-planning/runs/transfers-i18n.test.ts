// oms 1040: the giving-store column's words are in both locale files, with the same slots, and the Arabic is Arabic.
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'

const KEYS = ['col.givingStore', 'col.givingStoreHint', 'holds', 'holdsNoSale', 'sameCity', 'sameRegion', 'failed'].map(
  (k) => `transfers.${k}`,
)
const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown> | undefined)?.[p], locale)
const slots = (text: string) => [...text.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort()

describe('demand-planning-runs transfers — en and ar', () => {
  it.each([en, ar])('hold every key the column uses', (locale) => {
    for (const key of KEYS) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('keep the isolating slots of the stock and the days', () => {
    expect(slots(String(get(ar, 'transfers.holds')))).toEqual(['d', 'n'])
    expect(slots(String(get(en, 'transfers.holds')))).toEqual(['d', 'n'])
    expect(slots(String(get(ar, 'transfers.holdsNoSale')))).toEqual(['n'])
  })

  it('the Arabic is Arabic', () => {
    for (const key of KEYS) expect(String(get(ar, key))).toMatch(/[؀-ۿ]/)
  })
})

describe('demand-planning-runs order transfers — en and ar', () => {
  const ORDER_KEYS = ['col', 'colHint', 'from', 'separator'].map((k) => `orderTransfers.${k}`)
  it.each([en, ar])('hold every key the order line uses', (locale) => {
    for (const key of ORDER_KEYS) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
  it('the Arabic is Arabic', () => {
    for (const key of ORDER_KEYS) expect(String(get(ar, key))).toMatch(/[؀-ۿ]/)
  })
})

describe('the giving-store column says it is tonight (finding 15)', () => {
  it('in both languages', () => {
    expect(String(get(en, 'transfers.col.givingStore'))).toMatch(/tonight/)
    expect(String(get(ar, 'transfers.col.givingStore'))).toMatch(/الليلة/)
  })
})

describe('the list separator is the language’s (finding 10)', () => {
  it('Arabic uses the Arabic comma', () => {
    expect(String(get(ar, 'orderTransfers.separator'))).toMatch(/،/)
    expect(String(get(en, 'orderTransfers.separator'))).toMatch(/,/)
  })
})

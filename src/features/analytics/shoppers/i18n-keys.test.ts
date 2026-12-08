/**
 * oms 1059 — `shoppers` ships English and Arabic together (the page switches between them): the Arabic mirrors the
 * English keys exactly, every key the page builds from data exists in both, and the Arabic is Arabic.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/shoppers.json'
import ar from '@/locales/ar/shoppers.json'
import { SHOPPER_BANDS, SHOPPER_MIX_REASONS } from '@/core/models/shoppers'
import { hasLocaleKey } from '@/core/test/locale'

const leaves = (node: unknown, prefix = ''): string[] =>
  typeof node !== 'object' || node === null ? [prefix] : Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))

describe('shoppers — en and ar', () => {
  it('mirror each other', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it.each([en, ar])('hold every key the page builds from data', (locale) => {
    const keys = [
      ...SHOPPER_BANDS.map((b) => `band.${b}`),
      ...SHOPPER_MIX_REASONS.map((r) => `mix.reason.${r}`),
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((g) => `access.${g}`),
      ...['en', 'ar', 'label'].map((l) => `lang.${l}`),
      ...['members', 'sales', 'discount', 'depth', 'visits', 'promotionVisits', 'receipts', 'promotionReceipts', 'shared', 'sharedSales', 'sharedDiscount'].map((k) => `totals.${k}`),
      'menu.shoppers',
      'figure.fewerThan',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the Arabic is Arabic, not English left in place', () => {
    const latinOnly = leaves(ar).filter((key) => {
      const text = key.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown>)[p], ar) as string
      return !/[؀-ۿ]/.test(text) && !/^lang\.(en|ar)$/.test(key) && !/^format\./.test(key)
    })
    expect(latinOnly).toEqual([])
  })
})

/**
 * Oms 1071 — the `wasfaty-plus-orders` namespace ships English and Arabic together, mirrored, registered, and holding
 * every key the screen builds (the gate, the menu leaf, the find states, the kinds of number, every stamp and flag).
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { WP_ORDER_FLAGS, WP_ORDER_LIST_STATUSES, WP_ORDER_SEARCH_KINDS, WP_ORDER_STAMPS } from '@/core/models/wasfaty-plus-orders'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-plus-orders.json'
import ar from '@/locales/ar/wasfaty-plus-orders.json'

const NS = 'wasfaty-plus-orders'

describe(`${NS} — en and ar`, () => {
  it('mirror each other', () => expect(mirrorProblems(en, ar)).toEqual([]))

  it('are registered', () => {
    expect(i18n.options.ns).toContain(NS)
    expect(i18n.getResourceBundle('en', NS)).toEqual(en)
    expect(i18n.getResourceBundle('ar', NS)).toEqual(ar)
  })

  it.each([en, ar])('hold every key the screen builds', (locale) => {
    const keys = [
      'title',
      'subtitle',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      'menu.orders',
      ...['label', 'box', 'hint', 'submit'].map((k) => `search.${k}`),
      ...['prompt', 'reading', 'nothingFound', 'truncated', 'failedTitle', 'failedFallback', 'count_other'].map((k) => `find.${k}`),
      ...WP_ORDER_SEARCH_KINDS.map((k) => `kind.${k}`),
      ...WP_ORDER_STAMPS.map((k) => `stamp.${k}`),
      ...WP_ORDER_FLAGS.map((k) => `flag.${k}`),
      ...['notFound', 'failedTitle', 'failedFallback'].map((k) => `order.${k}`),
      // 1073 · the reveal, the two ways to find, the store list's statuses and refusals
      ...['show', 'logged', 'title', 'revealedAt', 'failedTitle', 'notLogged', 'failedFallback'].map((k) => `reveal.${k}`),
      ...['label', 'search', 'store'].map((k) => `mode.${k}`),
      ...['all', ...WP_ORDER_LIST_STATUSES].map((k) => `storeList.status.${k}`),
      ...['storeRequired', 'invalid', 'reversed', 'tooLong'].map((k) => `storeList.problem.${k}`),
      ...['prompt', 'reading', 'none', 'failedTitle', 'failedFallback', 'count_other'].map((k) => `storeList.${k}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the leaf is Wasfaty+ orders / طلبات وصفتي بلس', () => {
    expect(en.menu.orders).toBe('Wasfaty+ orders')
    expect(ar.menu.orders).toBe('طلبات وصفتي بلس')
  })
})

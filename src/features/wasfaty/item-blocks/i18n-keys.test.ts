/**
 * Oms 1067 — the `wasfaty-item-blocks` namespace ships English and Arabic together, mirrored, registered, and holding every
 * key the list builds (the gate, the menu leaf, the filter, the list states, every column, the export).
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-item-blocks.json'
import ar from '@/locales/ar/wasfaty-item-blocks.json'
import { itemBlockColumns } from './columns'

const NS = 'wasfaty-item-blocks'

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
      'menu.list',
      ...['label', 'store', 'item', 'submit', 'reset', 'hint'].map((k) => `filter.${k}`),
      ...['reading', 'none', 'count_other', 'failedTitle', 'failedFallback'].map((k) => `list.${k}`),
      ...itemBlockColumns().map((c) => `col.${c.key}`),
      ...['button', 'sheet', 'failed', 'failedHint'].map((k) => `export.${k}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })
})

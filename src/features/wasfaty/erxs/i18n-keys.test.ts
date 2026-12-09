/**
 * Oms 1066 — the `wasfaty-erxs` namespace ships English and Arabic together, mirrored, registered, and holding every key
 * the screen builds (the gate, the area's menu group, the look-up states, every column).
 */
import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-erxs.json'
import ar from '@/locales/ar/wasfaty-erxs.json'
import { erxColumns } from './columns'

const NS = 'wasfaty-erxs'

describe(`${NS} — en and ar`, () => {
  it('mirror each other', () => expect(mirrorProblems(en, ar)).toEqual([]))

  it('are registered', () => {
    expect(i18n.options.ns).toContain(NS)
    expect(i18n.getResourceBundle('en', NS)).toEqual(en)
    expect(i18n.getResourceBundle('ar', NS)).toEqual(ar)
  })

  it.each([en, ar])('hold every key the screen builds', (locale) => {
    const lookup = ['prompt', 'reading', 'nothingFound', 'serviceDownTitle', 'serviceDownHint', 'notConfiguredTitle', 'notConfiguredHint', 'failedTitle', 'failedFallback']
    const keys = [
      'title',
      'subtitle',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      'menu.group',
      'menu.erxs',
      ...['label', 'box', 'hint', 'submit'].map((k) => `search.${k}`),
      ...lookup.map((k) => `lookup.${k}`),
      ...erxColumns(((k: string) => k) as unknown as TFunction).map((c) => `col.${c.key}`),
      'value.yes',
      'value.no',
      ...['button', 'sheet', 'failed', 'failedHint'].map((k) => `export.${k}`),
      'list.count_other',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the group is Wasfaty / وصفتي', () => {
    expect(en.menu.group).toBe('Wasfaty')
    expect(ar.menu.group).toBe('وصفتي')
  })
})

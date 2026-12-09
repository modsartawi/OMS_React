/**
 * Oms 1069 — the `wasfaty-drugs` namespace ships English and Arabic together, mirrored, registered, and holding every key
 * the screen builds (the gate, the menu leaf, the filter, the actions, the refusals, every column).
 */
import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { WASFATY_DRUG_LIST_ERRORS } from '@/core/models/wasfaty-drugs'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-drugs.json'
import ar from '@/locales/ar/wasfaty-drugs.json'
import { drugColumns } from './columns'

const NS = 'wasfaty-drugs'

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
      'menu.drugs',
      'search.label',
      'search.placeholder',
      ...['label', 'all', 'blocked', 'needReview'].map((k) => `show.${k}`),
      ...['none', 'drug', 'blocked', 'notBlocked', 'needReview', 'reviewed'].map((k) => `selected.${k}`),
      ...['block', 'unblock', 'review'].map((k) => `action.${k}`),
      ...['reading', 'failedTitle', 'failedFallback', 'count_other'].map((k) => `list.${k}`),
      ...drugColumns(((k: string) => k) as unknown as TFunction).map((c) => `col.${c.key}`),
      'value.yes',
      'value.no',
      ...['button', 'sheet', 'failed', 'failedHint'].map((k) => `export.${k}`),
      'refusal.title',
      'refusal.fallback',
      ...Object.values(WASFATY_DRUG_LIST_ERRORS).map((c) => `refusal.${c}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })
})

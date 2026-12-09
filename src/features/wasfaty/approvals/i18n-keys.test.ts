/**
 * Oms 1066 — the `wasfaty-approvals` namespace ships English and Arabic together, mirrored, registered, and holding every key
 * the screen builds (the gate, the menu leaf, the look-up states, every column, the drill-down).
 */
import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-approvals.json'
import ar from '@/locales/ar/wasfaty-approvals.json'
import { aprColumns } from './columns'

const NS = 'wasfaty-approvals'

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
      'menu.approvals',
      ...['title', 'close', 'noModel', 'viewReading', 'viewFailed', 'activities', 'authorization', 'diagnoses', 'status'].map((k) => `detail.${k}`),
      ...['itemNumber', 'description', 'quantity', 'pack', 'list', 'net', 'patientShare', 'paymentAmount', 'approved', 'denial', 'instructions'].map((k) => `activity.${k}`),
      ...['label', 'box', 'hint', 'submit'].map((k) => `search.${k}`),
      ...lookup.map((k) => `lookup.${k}`),
      ...aprColumns(((k: string) => k) as unknown as TFunction).map((c) => `col.${c.key}`),
      'value.yes',
      'value.no',
      ...['button', 'sheet', 'failed', 'failedHint'].map((k) => `export.${k}`),
      'list.count_other',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })
})

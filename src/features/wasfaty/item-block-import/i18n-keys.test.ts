/**
 * Oms 1067 — the `wasfaty-item-block-import` namespace ships English and Arabic together, mirrored, registered, and holding
 * every key the import builds (the gate, the menu leaf, the cap, the drop zone, every invalid reason, every outcome, every
 * refusal).
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { ITEM_BLOCK_INVALID_REASONS, ITEM_BLOCK_OUTCOMES, WASFATY_ITEM_BLOCK_ERRORS } from '@/core/models/wasfaty-item-blocks'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-item-block-import.json'
import ar from '@/locales/ar/wasfaty-item-block-import.json'

const NS = 'wasfaty-item-block-import'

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
      'menu.import',
      'cap',
      'format',
      ...['zone', 'pick', 'file', 'unreadable'].map((k) => `drop.${k}`),
      'fromFile',
      'paste.label',
      'paste.hint',
      'rowCount_other',
      'overCap',
      'clear',
      'preview',
      'apply',
      'applyHint',
      ...['block', 'unblock', 'invalid', 'clean', 'nothing', 'fix'].map((k) => `summary.${k}`),
      ...['line', 'storeCode', 'itemNumber', 'reason', 'text', 'action', 'outcome'].map((k) => `col.${k}`),
      ...ITEM_BLOCK_INVALID_REASONS.map((k) => `reason.${k}`),
      'action.Block',
      'action.Unblock',
      ...ITEM_BLOCK_OUTCOMES.map((k) => `outcome.${k}`),
      'result.done',
      'result.at',
      ...['title', 'fallback', ...Object.values(WASFATY_ITEM_BLOCK_ERRORS)].map((k) => `refusal.${k}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the cap is 5,000 rows', () => expect(en.cap.replace('{{cap}}', '5,000')).toBe('Up to 5,000 rows per apply.'))
})

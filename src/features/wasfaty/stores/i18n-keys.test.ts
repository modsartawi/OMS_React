/**
 * Oms 1068 — the `wasfaty-stores` namespace ships English and Arabic together, mirrored, registered, and holding every key
 * the screen builds (the gate, the menu leaf, the search box, the form, the password hint and every refusal).
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { WASFATY_LOGIN_ERRORS } from '@/core/models/wasfaty-login'
import { hasLocaleKey } from '@/core/test/locale'
import { mirrorProblems } from '@/core/wasfaty/locale-shape'
import en from '@/locales/en/wasfaty-stores.json'
import ar from '@/locales/ar/wasfaty-stores.json'

const NS = 'wasfaty-stores'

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
      'menu.stores',
      ...['label', 'box', 'hint', 'submit'].map((k) => `search.${k}`),
      'lookup.prompt',
      'lookup.reading',
      ...['store', 'senderId', 'newRow', 'userName', 'password', 'passwordHint', 'passwordRequired', 'passwordSet', 'passwordNotSet', 'save', 'saved'].map((k) => `form.${k}`),
      ...['title', 'readTitle', 'fallback', ...Object.values(WASFATY_LOGIN_ERRORS)].map((k) => `refusal.${k}`),
      // Oms 1084: the list, New and Export.
      ...['filterLabel', 'filterBox', 'filterHint', 'filterSubmit', 'new', 'export', 'exportFailed', 'exportFailedHint', 'reading', 'failedTitle', 'failedFallback', 'none', 'count_other', 'passwordSet', 'passwordNotSet', 'back'].map((k) => `list.${k}`),
      ...['storeCode', 'storeName', 'userName', 'senderId', 'passwordSet'].map((k) => `col.${k}`),
      ...['title', 'prompt', 'check'].map((k) => `new.${k}`),
      // Oms 1085: Delete after the code is typed again (refusals WFL-00005/6 ride in WASFATY_LOGIN_ERRORS above).
      ...['open', 'title', 'explain', 'box', 'cancel', 'confirm', 'deleting', 'refusedTitle', 'done'].map((k) => `delete.${k}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the hint tells the operator a blank password keeps the current one', () => {
    expect(en.form.passwordHint).toBe('Leave blank to keep the current password.')
  })

  it('a login with no stored password says it is required (oms 1084)', () => {
    expect(en.form.passwordRequired).toBe('Required for a new login.')
    expect(ar.form.passwordRequired).not.toBe(ar.form.passwordHint)
  })

  it('a delete says "Deleted" and words both refusals (oms 1085)', () => {
    expect(en.delete.done).toBe('Deleted')
    expect(ar.delete.done).not.toBe(en.delete.done)
    expect(en.refusal['WFL-00005']).not.toBe(en.refusal['WFL-00006'])
    expect(ar.refusal['WFL-00005']).not.toBe(ar.refusal['WFL-00006'])
  })
})

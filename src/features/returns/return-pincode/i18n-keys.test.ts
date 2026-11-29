/**
 * BackOffice ticket 4541 (spec 4536 D9) — the `return-pincode` namespace ships English and Arabic together and mirrors
 * exactly. It is registered, and every key the page BUILDS (the gate, the menu leaf, each pincode type, the verdict and
 * every `RTP` refusal) has words in both.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import en from '@/locales/en/return-pincode.json'
import ar from '@/locales/ar/return-pincode.json'
import { hasLocaleKey, localeAt } from '@/core/test/locale'
import { pincodeTypeChoices } from './form'
import { RTP_REFUSAL_CODES, doorRefusal, refusalKey, verdictLabel } from './labels'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

describe('return-pincode — en and ar mirror each other', () => {
  it('the same keys', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('no Arabic value is blank or copied from English', () => {
    for (const key of leaves(ar)) {
      const value = localeAt(ar, key) as string
      expect([key, value.trim() === '']).toEqual([key, false])
      expect([key, value === localeAt(en, key)]).toEqual([key, false])
    }
  })
})

describe('return-pincode — registered', () => {
  it('in both languages', () => {
    expect(i18n.options.ns).toContain('return-pincode')
    expect(i18n.getResourceBundle('en', 'return-pincode')).toEqual(en)
    expect(i18n.getResourceBundle('ar', 'return-pincode')).toEqual(ar)
  })
})

describe('return-pincode — the keys the page builds exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the gate, the menu, the steps, every type, verdict and refusal', (_lang, locale) => {
    const keys = [
      'title',
      'subtitle',
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      'menu.pincode',
      ...['label', 'store', 'trx', 'action', 'loading'].map((k) => `load.${k}`),
      ...['label', 'documentType', 'soldAt', 'age', 'window', 'within', 'outside', 'soldOn', 'newPos', 'legacyPos', 'memberMobile', 'noMobile'].map(
        (k) => `invoice.${k}`,
      ),
      ...['label', 'checking'].map((k) => `verdict.${k}`),
      verdictLabel({ allowed: true, errorCode: null, message: null }).key,
      verdictLabel({ allowed: false, errorCode: 'NEW', message: null }).key,
      'type.label',
      ...pincodeTypeChoices(true).map((c) => `type.${c}`),
      ...['label', 'mobile', 'mobileHint', 'action', 'sending', 'sent', 'again'].map((k) => `send.${k}`),
      ...RTP_REFUSAL_CODES.map((c) => refusalKey(c) as string),
      doorRefusal(null).key,
      'refusal.noRight',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })
})

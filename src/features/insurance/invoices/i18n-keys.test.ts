/**
 * Ticket 1012 (BackOffice spec 4649) — the `insurance-invoices` namespace ships English and Arabic together and mirrors
 * exactly: an English plural (`_one` / `_other`) is all SIX Arabic forms. It is registered, and every key the screen BUILDS
 * (a state, a returned answer, an undispense state, a column, a link hint) has words in both. Prior art: the referrals
 * console's `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import en from '@/locales/en/insurance-invoices.json'
import ar from '@/locales/ar/insurance-invoices.json'
import { hasLocaleKey, localeAt } from '@/core/test/locale'
import { COLUMN_IDS } from './columns'
import { INVOICE_STATES, RETURNED_STATES, UNDISPENSE_STATES } from './wire'

const EN_PLURAL = ['_one', '_other']
const AR_PLURAL = ['_zero', '_one', '_two', '_few', '_many', '_other']

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}
const pluralBase = (key: string, forms: string[]) => forms.map((f) => (key.endsWith(f) ? key.slice(0, -f.length) : null)).find((b) => b !== null) ?? null
function shape(keys: string[], forms: string[]) {
  const plain = new Set<string>()
  const plurals = new Map<string, Set<string>>()
  for (const key of keys) {
    const base = pluralBase(key, forms)
    if (base === null) plain.add(key)
    else plurals.set(base, (plurals.get(base) ?? new Set()).add(key.slice(base.length)))
  }
  return { plain, plurals }
}

describe('insurance-invoices — en and ar mirror each other', () => {
  const enShape = shape(leaves(en), EN_PLURAL)
  const arShape = shape(leaves(ar), AR_PLURAL)

  it('the same non-plural keys and plural families', () => {
    expect([...arShape.plain].sort()).toEqual([...enShape.plain].sort())
    expect([...arShape.plurals.keys()].sort()).toEqual([...enShape.plurals.keys()].sort())
  })

  it('English plurals have _one and _other; Arabic ones all six', () => {
    for (const [base, forms] of enShape.plurals) expect([base, [...forms].sort()]).toEqual([base, [...EN_PLURAL].sort()])
    for (const [base, forms] of arShape.plurals) expect([base, [...forms].sort()]).toEqual([base, [...AR_PLURAL].sort()])
  })

  it('no Arabic value is blank or copied from English', () => {
    for (const key of leaves(ar)) {
      const value = localeAt(ar, key) as string
      expect([key, value.trim() === '']).toEqual([key, false])
      expect([key, value === localeAt(en, key)]).toEqual([key, false])
    }
  })

  it('every placeholder an English sentence takes, its Arabic takes too', () => {
    const slots = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
    for (const key of enShape.plain) expect([key, slots(localeAt(ar, key) as string)]).toEqual([key, slots(localeAt(en, key) as string)])
  })
})

describe('insurance-invoices — registered', () => {
  it('in both languages', () => {
    expect(i18n.options.ns).toContain('insurance-invoices')
    expect(i18n.getResourceBundle('en', 'insurance-invoices')).toEqual(en)
    expect(i18n.getResourceBundle('ar', 'insurance-invoices')).toEqual(ar)
  })
})

describe('insurance-invoices — the keys the screen builds exist', () => {
  const ACCESS = ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint']

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the gate, the menu, the search, every state, returned, undispense, column, link and return column', (_lang, locale) => {
    const keys = [
      'title',
      'subtitle',
      ...ACCESS.map((k) => `access.${k}`),
      'menu.invoices',
      ...['label', 'box', 'from', 'to', 'rangeHint', 'legacyHint', 'reversed', 'submit', 'required'].map((k) => `search.${k}`),
      ...INVOICE_STATES.map((s) => `state.${s}`),
      ...RETURNED_STATES.map((s) => `returned.${s}`),
      'returned.unknown',
      ...UNDISPENSE_STATES.map((s) => `undispense.${s}`),
      'undispense.unknown',
      ...COLUMN_IDS.map((c) => `col.${c}`),
      ...['open', 'referral', 'askNphies', 'askReferral'].map((k) => `link.${k}`),
      ...['title', 'receipt', 'store', 'date', 'amount', 'expand', 'collapse'].map((k) => `returns.${k}`),
      ...['prompt', 'empty', 'failed', 'reading', 'truncated'].map((k) => `list.${k}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
    expect(hasLocaleKey(locale, 'list.count_other')).toBe(true)
  })

  it('the box says what it takes, in English', () => {
    expect(localeAt(en, 'search.box')).toBe('Approval no., authorization ID or patient ID')
    expect(localeAt(en, 'link.askNphies')).toBe('Ask Nphies support to undispense {{authId}}')
    expect(localeAt(en, 'search.legacyHint')).toBe('Returns made on a legacy till are not counted here.')
  })
})

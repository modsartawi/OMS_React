/**
 * Ticket 4569 (BackOffice spec 4563) — the `care-connect` namespace ships English and Arabic together and mirrors
 * exactly: an English plural (`_one` / `_other`) is all SIX Arabic forms. It is registered, and every key the screens
 * BUILD (a status, a reason, a tile, a line outcome, a guard's empty state, a money figure, a document kind, a setting
 * problem) has words in both.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import en from '@/locales/en/care-connect.json'
import ar from '@/locales/ar/care-connect.json'
import { CARE_CONNECT_DOCUMENT_KINDS, CARE_CONNECT_REASONS, CARE_CONNECT_STATUSES } from '@/core/models/care-connect-support'
import { hasLocaleKey, localeAt } from '@/core/test/locale'
import { TILE_IDS } from './filter'
import { LINE_OUTCOMES, MONEY_FIGURES, type EmptyFindings } from './sections'
import type { AgingProblem } from './settings'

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

describe('care-connect — en and ar mirror each other', () => {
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

describe('care-connect — registered', () => {
  it('in both languages', () => {
    expect(i18n.options.ns).toContain('care-connect')
    expect(i18n.getResourceBundle('en', 'care-connect')).toEqual(en)
    expect(i18n.getResourceBundle('ar', 'care-connect')).toEqual(ar)
  })
})

describe('care-connect — the keys the screens build exist', () => {
  const EMPTY: EmptyFindings[] = ['noFindings', 'notChecked', 'pending']
  const PROBLEMS: AgingProblem[] = ['missing', 'notNumber', 'notWhole', 'outOfRange']
  const ACCESS = ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint']

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: both gates, the menu, every status, reason, tile, outcome, empty state, figure, kind and problem', (_lang, locale) => {
    const keys = [
      ...ACCESS.map((k) => `access.${k}`),
      ...ACCESS.map((k) => `settings.access.${k}`),
      'menu.careConnect',
      'menu.settings',
      ...CARE_CONNECT_STATUSES.map((s) => `status.${s}`),
      'status.unknown',
      ...CARE_CONNECT_REASONS.map((r) => `reason.${r}`),
      'reason.unknown',
      ...TILE_IDS.map((id) => `tile.${id}`),
      ...LINE_OUTCOMES.map((o) => `outcome.${o}`),
      'outcome.unknown',
      ...EMPTY.map((e) => `case.guards.empty.${e}`),
      ...MONEY_FIGURES.map((f) => `case.money.name.${f}`),
      ...CARE_CONNECT_DOCUMENT_KINDS.map((k) => `case.documents.kind.${k}`),
      ...PROBLEMS.map((p) => `settings.problem.${p}`),
      // Code review: the states the review fixes added.
      'tile.NOT_INVOICED_loading',
      'case.guards.unknown',
      'case.money.notCompared',
      'case.documents.unavailable',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the list counts with a plural', (_lang, locale) => {
    expect(hasLocaleKey(locale, 'list.count_other')).toBe(true)
  })
})

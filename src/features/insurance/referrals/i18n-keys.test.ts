/**
 * Ticket 4567 (BackOffice spec 4563) — the `insurance-referrals` namespace ships English and Arabic together and mirrors
 * exactly: an English plural (`_one` / `_other`) is all SIX Arabic forms. It is registered, and every key the screens
 * BUILD (a status, a reason, a tile, a store state, a banner and its button and why, an act reason, an outcome, a dialog
 * problem, a verdict, an age unit) has words in both.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import en from '@/locales/en/insurance-referrals.json'
import ar from '@/locales/ar/insurance-referrals.json'
import {
  ACT_REASONS,
  REFERRAL_ACT_CODES,
  REFERRAL_ACTIONS,
  REFERRAL_HQ_STATES,
  REFERRAL_REASONS,
  REFERRAL_STATUSES,
  REFERRAL_STORE_STATES,
  SETTLE_VERDICTS,
} from '@/core/models/insurance-referral-support'
import { hasLocaleKey, localeAt } from '@/core/test/locale'
import type { ActProblem } from './acts'
import type { BannerButtonKind, DisabledWhy } from './banner'
import { TILE_IDS } from './filter'
import { ROW_ACTIONS, ROW_STATUSES, type AgeUnit } from './words'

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

describe('insurance-referrals — en and ar mirror each other', () => {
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

describe('insurance-referrals — registered', () => {
  it('in both languages', () => {
    expect(i18n.options.ns).toContain('insurance-referrals')
    expect(i18n.getResourceBundle('en', 'insurance-referrals')).toEqual(en)
    expect(i18n.getResourceBundle('ar', 'insurance-referrals')).toEqual(ar)
  })
})

describe('insurance-referrals — the keys the screens build exist', () => {
  const ACCESS = ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint']
  const BUTTONS: BannerButtonKind[] = ['giveBack', 'settle', 'resend', 'readAgain']
  const WHY: DisabledWhy[] = ['needsAct', 'completed', 'openOnTill', 'noAttempt']
  const PROBLEMS: ActProblem[] = ['reasonMissing', 'attemptMissing', 'verdictMissing', 'referenceMissing', 'referenceTooLong']
  const AGES: AgeUnit[] = ['minutes', 'hours', 'days']

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the gate, the menu, every status, reason, tile, state, banner, button, why, act reason, outcome, problem and verdict', (_lang, locale) => {
    const keys = [
      ...ACCESS.map((k) => `access.${k}`),
      'menu.referrals',
      ...REFERRAL_STATUSES.map((s) => `status.${s}`),
      'status.unknown',
      ...REFERRAL_REASONS.map((r) => `reason.${r}`),
      'reason.unknown',
      ...TILE_IDS.map((id) => `tile.${id}`),
      ...REFERRAL_HQ_STATES.map((s) => `hqState.${s}`),
      'hqState.none',
      'hqState.unknown',
      ...REFERRAL_STORE_STATES.map((s) => `storeState.${s}`),
      'storeState.none',
      'storeState.unknown',
      ...ROW_ACTIONS.map((a) => `rowAction.${a}`),
      'rowAction.unknown',
      ...ROW_STATUSES.map((s) => `rowStatus.${s}`),
      'rowStatus.unknown',
      ...[...REFERRAL_ACTIONS, 'unknown'].flatMap((a) => [`banner.${a}.title`, `banner.${a}.hint`]),
      ...BUTTONS.map((b) => `banner.button.${b}`),
      ...WHY.map((w) => `banner.why.${w}`),
      ...ACT_REASONS.map((r) => `actReason.${r}`),
      'actReason.unknown',
      ...REFERRAL_ACT_CODES.map((c) => `outcome.${c}`),
      'outcome.unknown',
      ...PROBLEMS.map((p) => `dialog.problem.${p}`),
      ...SETTLE_VERDICTS.flatMap((v) => [`settle.verdicts.${v}.title`, `settle.verdicts.${v}.note`]),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: the list count and each age unit carry a plural', (_lang, locale) => {
    expect(hasLocaleKey(locale, 'list.count_other')).toBe(true)
    for (const unit of AGES) expect([unit, hasLocaleKey(locale, `age.${unit}_other`)]).toEqual([unit, true])
  })

  it('"needs the Act grant" is the words a disabled act carries in English', () => {
    expect(localeAt(en, 'banner.why.needsAct')).toBe('Needs the Act grant')
  })
})

/**
 * Every key the Store tab (oms 1003) builds from a code exists in English and Arabic: the week-check and write
 * refusals, the roster kinds, statuses and sources, the history's actions and capacities, the weekdays and the
 * staffing fields. The namespace's parity lives in `./i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-duty.json'
import ar from '@/locales/ar/store-duty.json'
import { HISTORY_KEYS } from './DecisionHistory'
import { DUTY_WRITE_CODES, STORE_REFUSAL_KEYS } from './store-refusal'
import { DUTY_WEEK_CODES } from './week'
import { DUTY_KINDS } from './wire'

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const KEYS = [
  ...STORE_REFUSAL_KEYS,
  'store.refusal.notGranted',
  ...DUTY_KINDS.map((k) => `store.kind.${k}`),
  ...['APPLIES_TODAY', 'BENEATH', 'PLANNED', 'ENDED'].map((s) => `store.status.${s}`),
  ...['SEED', 'PROPOSAL', 'HEAD_OFFICE'].map((s) => `store.source.${s}`),
  ...HISTORY_KEYS,
  ...[1, 2, 3, 4, 5, 6, 7].map((d) => `week.days.${d}`),
  ...['pharmacistsDay', 'hoursPerPharmacistDay', 'pharmacistsFriday', 'hoursPerPharmacistFriday', 'overlapHours'].map((f) => `week.staffing.${f}`),
  ...['sunThu', 'fri', 'sat', 'all'].map((q) => `week.picks.${q}`),
  ...['noteRequired', 'endRequired', 'endBeforeStart', 'reasonRequired', 'periodRequired'].map((p) => `store.write.problem.${p}`),
]

describe('store tab keys exist in EN and AR', () => {
  it('every week and write refusal code has a key', () => {
    expect(STORE_REFUSAL_KEYS).toHaveLength(DUTY_WEEK_CODES.length + DUTY_WRITE_CODES.length)
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('every built key is a string in %s', (_, locale) => {
    for (const key of KEYS) expect([key, typeof at(locale, key)]).toEqual([key, 'string'])
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('screens say "opening stretch", never "shift" (%s)', (_, locale) => {
    const text = JSON.stringify({ store: locale.store, week: locale.week, hours: locale.hours })
    expect(text).not.toMatch(/\bshifts?\b/i)
    expect(text).not.toMatch(/وردي/)
  })
})

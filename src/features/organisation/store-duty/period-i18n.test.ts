/**
 * oms 1005's own keys in the `store-duty` namespace (`calendar`, `admin`, `calendar.refusal`): every refusal code the
 * Calendar and Administration doors send, and every key the tabs build from data, exists in English and Arabic.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-duty.json'
import ar from '@/locales/ar/store-duty.json'
import { ApiError } from '@/core/api'
import { OPS_CHAIN_LEVELS } from './chain'
import { DUTY_PERIOD_CODES, periodRefusal } from './period-refusals'
import { DUTY_KINDS } from './wire'

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const built = [
  ...DUTY_PERIOD_CODES.map((c) => `calendar.refusal.${c}`),
  ...DUTY_KINDS.map((k) => `admin.kind.${k}`),
  ...OPS_CHAIN_LEVELS.map((l) => `admin.level.${l}`),
  ...['missing', 'reversed'].map((p) => `calendar.dates.problem.${p}`),
  ...['set', 'move'].flatMap((a) => [`calendar.dates.${a}.title`, `calendar.dates.${a}.effect`, `calendar.table.${a}`]),
]

const refused = (code: string, message = 'English / عربي') =>
  new ApiError('business', message, 400, [{ errorCode: code, errorMessage: message } as never])

describe('store-duty calendar and admin keys', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('every built key exists in %s', (_, locale) => {
    for (const key of built) expect([key, typeof at(locale, key)]).toEqual([key, 'string'])
  })

  it('a known code reads as its key; an unknown one keeps the server text; nothing at all reads the fallback', () => {
    expect(periodRefusal(refused('DutyPeriodDatesAlreadySet'))).toEqual({ key: 'calendar.refusal.DutyPeriodDatesAlreadySet' })
    expect(periodRefusal(refused('DutySomethingNew', 'New / جديد'))).toEqual({ text: 'New / جديد' })
    expect(periodRefusal(new Error('boom'))).toEqual({ key: 'calendar.refusal.fallback' })
  })
})

/**
 * The `store-duty` namespace ships English and Arabic together (F for oms 1003-1005): the Arabic file mirrors the
 * English keys exactly, no Arabic value is blank or copied, the five ScreenGate sentences exist, and every key the
 * page shell builds exists in both. Tickets add their own key tests in their own files (`week-i18n.test.ts`,
 * `proposal-i18n.test.ts`, `period-i18n.test.ts`); this file stays the shell's.
 * Prior art: `src/features/nphies/undispense/i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-duty.json'
import ar from '@/locales/ar/store-duty.json'
import { DUTY_TABS } from './tabs'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('store-duty i18n keys exist in EN and AR', () => {
  it('the Arabic file mirrors the English keys exactly', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('no Arabic value is left blank or copied from English', () => {
    for (const key of leaves(ar)) {
      const value = at(ar, key) as string
      expect([key, value.trim() === '']).toEqual([key, false])
      expect([key, value === at(en, key)]).toEqual([key, false])
    }
  })

  it.each([en, ar])('the five ScreenGate sentences', (locale) => {
    for (const key of ['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'])
      expect([key, typeof at(locale, `access.${key}`)]).toEqual([key, 'string'])
  })

  it.each([en, ar])('every key the page shell builds, and one heading per ticket object', (locale) => {
    const keys = [
      'menu.duty',
      'title',
      'subtitle',
      'tabs.label',
      ...DUTY_TABS.map((tab) => `tabs.${tab}`),
      ...['store', 'week', 'hours', 'propose', 'awaiting', 'missing', 'calendar', 'admin'].map((o) => `${o}.title`),
      ...['store', 'propose', 'calendar'].map((o) => `${o}.refusal.fallback`),
    ]
    for (const key of keys) expect([key, typeof at(locale, key)]).toEqual([key, 'string'])
  })
})

/**
 * The `store-card` namespace (BackOffice spec 4682, ticket 4685) ships English and Arabic together: the Arabic file mirrors
 * the English keys exactly, no Arabic value is blank or copied, and the five ScreenGate sentences exist in both.
 * Prior art: `src/features/organisation/hierarchy-board/i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-card.json'
import ar from '@/locales/ar/store-card.json'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('store-card i18n keys exist in EN and AR', () => {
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

  it.each([en, ar])('the five ScreenGate sentences, the menu and the page', (locale) => {
    const keys = ['access.checking', 'access.deniedTitle', 'access.deniedHint', 'access.unreachableTitle', 'access.unreachableHint', 'menu.card', 'title', 'subtitle']
    for (const key of keys) expect([key, typeof at(locale, key)]).toEqual([key, 'string'])
  })
})

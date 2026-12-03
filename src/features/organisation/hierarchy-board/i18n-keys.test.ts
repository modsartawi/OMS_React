/**
 * The `hierarchy-board` namespace ships English and Arabic together (F for oms 1001-1002): the Arabic file mirrors the
 * English keys exactly, no Arabic value is blank or copied, the five ScreenGate sentences exist, and the menu and
 * section headings exist in both. Tickets add their own key tests in their own files; this file stays the shell's.
 * Prior art: `src/features/nphies/undispense/i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/hierarchy-board.json'
import ar from '@/locales/ar/hierarchy-board.json'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('hierarchy-board i18n keys exist in EN and AR', () => {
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

  it.each([en, ar])('the menu, the page and the section headings', (locale) => {
    const keys = ['menu.organisation', 'menu.board', 'title', 'subtitle', 'tree.title', 'panel.title', 'dialog.title', 'log.title']
    for (const key of keys) expect([key, typeof at(locale, key)]).toEqual([key, 'string'])
  })
})

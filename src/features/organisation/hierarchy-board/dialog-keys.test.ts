import { describe, expect, it } from 'vitest'
import en from '@/locales/en/hierarchy-board.json'
import ar from '@/locales/ar/hierarchy-board.json'

// Ticket 1002: the keys the action dialogs build at run time (the when line, the name and cover-end problems, the
// preview table's columns) exist in English and Arabic. Literal `t('…')` keys are scanned by `board-keys.test.ts`.

const at = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const built = [
  ...['today', 'planned', 'past'].flatMap((w) => [`dialog.when.${w}`, `dialog.when.${w}Label`]),
  ...['required', 'tooLong', 'notLatin'].map((p) => `dialog.name.${p}`),
  ...['endRequired', 'endBeforeStart'].map((p) => `dialog.cover.${p}`),
  ...['store', 'column', 'now', 'after'].map((c) => `dialog.preview.col.${c}`),
]

describe('hierarchy-board dialog keys built at run time', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    expect(built.filter((k) => typeof at(locale, k) !== 'string')).toEqual([])
  })
})

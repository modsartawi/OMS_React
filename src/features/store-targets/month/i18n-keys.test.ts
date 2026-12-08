/**
 * oms 1063 — the `store-target-months` namespace ships English and Arabic together (proof 8: no hard-coded text, both locale
 * files carry every label): the Arabic mirrors the English keys and interpolations exactly, no sentence is empty, the Arabic
 * is Arabic, and every key the pages build from data (a figure, a check, a block, a line's kind, a version's kind) exists.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/store-target-months.json'
import ar from '@/locales/ar/store-target-months.json'
import { ST_AMOUNT_COLUMNS, ST_CHECK_CODES } from '@/core/models/store-target-months'
import { CORRECTION_BLOCKS } from '@/core/store-targets/month'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}

const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('store-target-months — en and ar mirror each other', () => {
  it('the same keys', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it('the same interpolations in every sentence, and no empty sentence', () => {
    const vars = (text: string) => [...text.matchAll(/{{(\w+)}}/g)].map((m) => m[1]).sort()
    for (const key of leaves(en)) {
      expect([key, vars(String(get(ar, key)))]).toEqual([key, vars(String(get(en, key)))])
      expect([key, String(get(ar, key)).trim() !== '']).toEqual([key, true])
    }
  })

  it('the Arabic is Arabic: every sentence but the language names carries Arabic letters', () => {
    for (const key of leaves(ar).filter((k) => k !== 'lang.en' && k !== 'lang.ar'))
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })
})

describe('store-target-months — the keys the pages build exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
      ...ST_AMOUNT_COLUMNS.map((c) => `figure.${c}`),
      ...ST_CHECK_CODES.map((c) => `checks.code.${c}`),
      ...['note', 'tooLong'].map((b) => `checks.block.${b}`),
      ...CORRECTION_BLOCKS.map((b) => `correct.block.${b}`),
      ...['new', 'untouched', 'differs', 'same'].map((k) => `compare.kind.${k}`),
      ...['FOUND', 'PUBLISH', 'CORRECT'].map((k) => `kind.${k}`),
      ...['en', 'ar', 'label'].map((k) => `lang.${k}`),
      ...['warnedTitle', 'refusedTitle'].map((k) => `correct.${k}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })
})

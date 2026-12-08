/**
 * oms 1061 — "Arabic and English, right to left" and "No hard-coded text; both locale files carry every label": the
 * `field-visits` namespace ships both languages with the same keys and interpolations, every key the pages ask for
 * (literally or built from data) exists in both, and no page puts a word on screen outside `t()`.
 */
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/field-visits.json'
import ar from '@/locales/ar/field-visits.json'
import { FV_STAFF_JOBS } from '@/core/models/field-visits'
import type { FvChange } from './save-queue'
import type { PhotoRefusal } from '@/core/field-visits/photo'

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node !== 'object' || node === null) return [prefix]
  return Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))
}
const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const DIR = path.resolve(__dirname)
const SOURCES = readdirSync(DIR)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ file: f, text: readFileSync(path.join(DIR, f), 'utf8') }))
  // The menu's words are this namespace's too.
  .concat([{ file: 'menu-field-visits.ts', text: readFileSync(path.resolve(DIR, '../../../layout/menu-field-visits.ts'), 'utf8') }])

describe('field-visits — en and ar mirror each other', () => {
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

  it('🚩 the Arabic is Arabic: every sentence but the language names and the percent carries Arabic letters', () => {
    for (const key of leaves(ar).filter((k) => !['lang.en', 'ended.percent'].includes(k)))
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })
})

describe('field-visits — every key the pages ask for exists in both', () => {
  const literal = [
    ...new Set(
      SOURCES.flatMap(({ text }) => [...text.matchAll(/\bt\('([a-zA-Z0-9.]+)'/g), ...text.matchAll(/labelKey: 'field-visits:([a-zA-Z0-9.]+)'/g)].map((m) => m[1])),
    ),
  ]
  const built = [
    ...FV_STAFF_JOBS.map((j) => `staff.job.${j}`),
    ...(['type', 'unreadable'] satisfies PhotoRefusal[]).map((r) => `photo.refused.${r}`),
    ...(['answer', 'staff', 'words', 'photo'] satisfies FvChange['kind'][]).map((k) => `save.${k}`),
    ...['earlierDay', 'system', 'cannot'].map((k) => `readOnly.${k}`),
    ...['en', 'ar'].map((k) => `lang.${k}`),
    ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
  ]

  it('finds the pages’ keys (the scan works)', () => {
    expect(literal).toEqual(expect.arrayContaining(['end.compulsory', 'item.findingNeeded', 'menu.visit', 'save.failing']))
  })

  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    for (const key of [...literal, ...built]) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('🚩 no word on screen outside t(): no JSX text, no literal label, title, placeholder or aria-label', () => {
    for (const { file, text } of SOURCES) {
      const jsxText = [...text.matchAll(/(?<![=-])>\s*([A-Za-z؀-ۿ][^<>{}=;()&|?:]*?)\s*</g)]
        .map((m) => m[1])
        .filter((s) => !/^(return|const|let|if|else|export|function|type|interface)$/.test(s)) // code between two generics
      const attrs = [...text.matchAll(/\b(?:label|title|placeholder|aria-label)="([^"]+)"/g)].map((m) => m[1])
      expect([file, [...jsxText, ...attrs]]).toEqual([file, []])
    }
  })
})

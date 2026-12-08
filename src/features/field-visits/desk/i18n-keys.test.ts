/**
 * oms 1062 — "Arabic and English, right to left" and "No hard-coded text; both locale files carry every label" for the
 * desktop pages: every key they ask for (literally or built from data) exists in both locale files of the `field-visits`
 * namespace (the phone's test, `../visit/i18n-keys.test.ts`, holds the two files to the same keys, interpolations and
 * Arabic letters), and no page puts a word on screen outside `t()`. Each page root carries `dir` from the page language.
 */
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/field-visits.json'
import ar from '@/locales/ar/field-visits.json'
import { FV_LEVELS, FV_SCORE_BY } from '@/core/models/field-visits'
import { PLAN_STATUSES } from './plan'

const get = (locale: unknown, key: string) => key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const DIR = path.resolve(__dirname)
const SOURCES = readdirSync(DIR)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => ({ file: f, text: readFileSync(path.join(DIR, f), 'utf8') }))
  .concat([{ file: 'menu-field-visits.ts', text: readFileSync(path.resolve(DIR, '../../../layout/menu-field-visits.ts'), 'utf8') }])

describe('field-visits desktop — every key the pages ask for exists in both', () => {
  const literal = [
    ...new Set(
      SOURCES.flatMap(({ text }) =>
        [...text.matchAll(/\bt\('([a-zA-Z0-9.]+)'/g), ...text.matchAll(/labelKey: 'field-visits:([a-zA-Z0-9.]+)'/g), ...text.matchAll(/(?:titleKey|copyReasonKey)\('([a-zA-Z0-9.]+)'/g)].map((m) => m[1]),
      ),
    ),
  ]
  const built = [
    ...PLAN_STATUSES.map((s) => `plan.status.${s}`),
    ...['NO_TWIN', 'PAST', 'LEVEL', 'STORE', 'AREA', 'other'].map((r) => `plan.copy.reason.${r}`),
    ...[0, 1, 2, 3, 4, 5, 6].map((d) => `plan.weekday.${d}`),
    ...FV_SCORE_BY.map((b) => `area.byOption.${b}`),
    ...['age', 'visits'].map((o) => `area.orderOption.${o}`),
    ...['SEED', 'EDIT', 'IMPORT', 'other'].map((s) => `checklist.source.${s}`),
    ...FV_LEVELS.map((l) => `level.${l}`),
    ...['type', 'unreadable'].map((r) => `photo.refused.${r}`),
    ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((k) => `access.${k}`),
  ]

  it('finds the pages’ keys (the scan works)', () => {
    expect(literal).toEqual(expect.arrayContaining(['plan.title', 'checklist.made', 'store.points', 'area.notVisited', 'menu.checklist']))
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
        .filter((s) => !/^(return|const|let|if|else|export|function|type|interface)$/.test(s))
      const attrs = [...text.matchAll(/\b(?:label|title|placeholder|aria-label|hint)="([^"]+)"/g)].map((m) => m[1])
      expect([file, [...jsxText, ...attrs]]).toEqual([file, []])
    }
  })

  it('🚩 every page root sets the page language’s direction', () => {
    const pages = SOURCES.filter(({ file }) => file.endsWith('Page.tsx'))
    expect(pages.map((p) => p.file).sort()).toEqual(['AreaPage.tsx', 'ChecklistPage.tsx', 'PlanPage.tsx', 'StorePage.tsx', 'VisitReadPage.tsx'])
    for (const { file, text } of pages) expect([file, text.includes('<DeskFrame>')]).toEqual([file, true])
    const frame = SOURCES.find((s) => s.file === 'parts.tsx')?.text ?? ''
    expect(frame).toMatch(/<div dir=\{dir\} lang=\{lang\}/)
  })
})

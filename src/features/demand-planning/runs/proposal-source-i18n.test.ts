/**
 * oms 1050 — a proposed change request's source and figures speak English and Arabic: every key the list and the request page
 * write for it (including those built from a source code or a basis), in both locale files, and the same keys in both.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { hasLocaleKey, localeAt } from '@/core/test/locale'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { PROPOSAL_SOURCES } from '@/core/models/demand-planning-changes'

const leaves = (node: unknown, prefix = ''): string[] =>
  typeof node === 'string' ? [prefix] : Object.entries(node as Record<string, unknown>).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))

describe('oms 1050 — what proposed a change request, in both locales', () => {
  it('every key written, and every key built from a code', () => {
    const sources = ['ChangePage.tsx', 'ChangesPage.tsx', 'change-text.ts'].map((f) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf-8')).join('\n')
    const written = [...sources.matchAll(/t\('((?:change\.source|changes\.(?:source|basis|col))\.[\w.-]+)'/g)].map((m) => m[1])
    expect(written.length).toBeGreaterThan(25)
    const built = [
      ...PROPOSAL_SOURCES.map((s) => `changes.source.${s}`),
      'changes.source.person',
      ...['bench', 'factor', 'factorFor', 'note', 'none', 'percent'].map((b) => `changes.basis.${b}`),
      ...['emptyShelfDays', 'stockDays', 'unitsShort', 'stockValueAvg'].map((m) => `bench.metric.${m}`),
    ]
    for (const key of new Set([...written, ...built])) for (const locale of [en, ar]) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the two files carry the same keys for it', () => {
    for (const key of ['change.source', 'changes.source', 'changes.basis'])
      expect(leaves(localeAt(ar, key)).sort(), key).toEqual(leaves(localeAt(en, key)).sort())
  })

  it("the bench sentence names today's figure and the proposal's in both languages", () => {
    expect(en.changes.basis.bench).toContain('{{today}}')
    expect(en.changes.basis.bench).toContain('{{proposed}}')
    expect(ar.changes.basis.bench).toContain('{{today}}')
    expect(ar.changes.basis.bench).toContain('{{proposed}}')
  })
})

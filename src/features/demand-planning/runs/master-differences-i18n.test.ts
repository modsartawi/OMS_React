/**
 * oms 1034 — the masters section of the Comparison page speaks English and Arabic: every key it builds from the server's codes
 * (a mode, a filter, a rule, a request state, a column) exists in both. The en/ar mirror is `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { DIFFERENCE_SHOWS, RULE_LABELS } from './master-differences'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

describe('Comparison, on the new masters — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      ...['title', 'hint', 'mode', 'count', 'failedStores', 'none', 'run', 'runOption', 'noRun', 'loading', 'failedTitle', 'failed', 'store', 'show', 'shown', 'export', 'exportFailed', 'sheet', 'yes'],
      ...['off', 'trial', 'on'].map((m) => `modes.${m}`),
      ...DIFFERENCE_SHOWS.map((s) => `shows.${s}`),
      ...RULE_LABELS.map((r) => `rule.${r}`),
      ...['loading', 'imported', 'notFound', 'failed'].map((r) => `request.${r}`),
      ...['store', 'item', 'description', 'desktop', 'masters', 'rule', 'ruleId', 'request', 'excludedList', 'stock', 'note'].map((c) => `col.${c}`),
    ].map((k) => `comparison.masters.${k}`)
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})

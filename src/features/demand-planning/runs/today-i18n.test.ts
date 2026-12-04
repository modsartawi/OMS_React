/**
 * oms 1029 — Today and the grouped menu speak English and Arabic: every key the page and the menu build exists in both
 * locales (the en/ar mirror itself is `i18n-keys.test.ts`).
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { TOTAL_KEYS, WAITING_KEYS, type NextStepKey } from './today'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

const NEXT: NextStepKey[] = ['watch', 'failed', 'release', 'released', 'order']

describe('Today — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.today',
      'menu.order',
      'menu.supply',
      ...['title', 'subtitle', 'day', 'refresh', 'loading', 'off', 'failedTitle', 'failed', 'open', 'notBuilt', 'vendorDirect', 'noRun', 'moreRuns', 'released'].map(
        (k) => `today.${k}`,
      ),
      ...TOTAL_KEYS.map((k) => `today.total.${k}`),
      'today.warehouses.title',
      'today.warehouses.none',
      ...['warehouse', 'wave', 'run', 'release', 'sent', 'unmet', 'next'].map((c) => `today.warehouses.col.${c}`),
      ...NEXT.map((k) => `today.next.${k}`),
      'today.waiting.title',
      'today.waiting.none',
      ...WAITING_KEYS.flatMap((k) => [`today.waiting.${k}`, `today.waiting.hint.${k}`]),
      ...['title', 'none', 'note', 'all'].map((k) => `today.shortages.${k}`),
      ...['item', 'warehouse', 'runsOutOn', 'nextDelivery', 'stores'].map((c) => `today.shortages.col.${c}`),
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})

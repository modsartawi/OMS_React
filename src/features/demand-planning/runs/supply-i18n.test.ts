/**
 * oms 1022 — the Suppliers and Inbound pages' labels ship in English and Arabic (`demand-planning-runs`), and every key the
 * pages build from data (a status, a lead-time source, a fallback, an expected-date rule) exists in both. The two files
 * mirroring each other is `i18n-keys.test.ts`'s.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { EXPECTED_SOURCES, LEAD_TIME_SOURCES, SUPPLY_STATUSES } from '@/core/models/demand-planning-supply'

const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

describe('demand-planning-runs — the supply pages’ keys exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every status, source, fallback, column and sentence', (_, locale) => {
    const keys = [
      'menu.suppliers',
      'menu.inbound',
      ...SUPPLY_STATUSES.map((s) => `supply.status.${s}`),
      'supply.status.never',
      ...['warehouse', 'noWarehouse', 'failedTitle', 'failed', 'jobError', 'built', 'empty', 'off'].map((k) => `supply.${k}`),
      ...['title', 'subtitle', 'note', 'week', 'toInbound'].map((k) => `suppliers.${k}`),
      ...LEAD_TIME_SOURCES.map((s) => `suppliers.source.${s}`),
      'suppliers.fallback.planned',
      'suppliers.fallback.few',
      ...['supplier', 'name', 'median', 'p80', 'receipts', 'lines', 'onDate', 'source', 'items'].map((c) => `suppliers.col.${c}`),
      ...['title', 'subtitle', 'note', 'night', 'overdueTitle', 'byItem', 'linesOf', 'pickItem', 'overdueBadge', 'toSuppliers'].map((k) => `inbound.${k}`),
      ...EXPECTED_SOURCES.map((s) => `inbound.source.${s}`),
      ...[
        'item',
        'name',
        'openQty',
        'nextExpected',
        'overdueQty',
        'document',
        'supplier',
        'storageLocation',
        'sapDate',
        'confirmedDate',
        'expectedDate',
        'rule',
        'overdueFrom',
        'state',
      ].map((c) => `inbound.col.${c}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('the Arabic is Arabic, not the English copied over', () => {
    for (const key of ['menu.suppliers', 'menu.inbound', 'supply.off', 'suppliers.title', 'inbound.title', 'suppliers.fallback.planned'])
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })
})

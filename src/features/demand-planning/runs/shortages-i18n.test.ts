/**
 * oms 1023 — the Shortages and Projection pages' labels ship in English and Arabic (`demand-planning-runs`), and every key
 * the pages build from data (who built the projection, a series, a column) exists in both. The two files mirroring each
 * other is `i18n-keys.test.ts`'s.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { BUILT_BY } from '@/core/models/demand-planning-projection'

const get = (locale: unknown, key: string) =>
  key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale)

const SHORTAGE_COLUMNS = [
  'item',
  'name',
  'storageLocation',
  'stockToday',
  'runsOutOn',
  'nextDeliveryOn',
  'document',
  'supplier',
  'nextQty',
  'overdueQty',
  'daysWithoutStock',
  'shortQty',
  'unitsAffected',
  'stores',
] as const

const PROJECTION_SERIES = ['stock', 'inbound', 'draw', 'short'] as const

describe('demand-planning-runs — the shortage and projection pages’ keys exist', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s: every sentence, series and column', (_, locale) => {
    const keys = [
      'menu.shortages',
      ...BUILT_BY.map((b) => `shortages.builtBy.${b}`),
      ...['title', 'subtitle', 'note', 'day', 'export', 'exporting', 'exportFailed', 'empty', 'noProjection', 'noDelivery', 'open'].map(
        (k) => `shortages.${k}`,
      ),
      ...SHORTAGE_COLUMNS.map((c) => `shortages.col.${c}`),
      ...[
        'title',
        'subtitle',
        'note',
        'item',
        'show',
        'pickItem',
        'notProjected',
        'location',
        'stockToday',
        'shortQty',
        'firstShortDay',
        'neverShort',
        'chartAria',
        'stockPane',
        'flowPane',
        'daysTitle',
        'shortfallsTitle',
        'inboundTitle',
        'overdueBadge',
        'toShortages',
      ].map((k) => `projection.${k}`),
      ...PROJECTION_SERIES.map((s) => `projection.series.${s}`),
      ...['day', 'store', 'drawQty', 'document', 'supplier', 'openQty', 'expectedDate', 'rule', 'state'].map((c) => `projection.col.${c}`),
    ]
    for (const key of keys) expect([key, typeof get(locale, key)]).toEqual([key, 'string'])
  })

  it('the Arabic is Arabic, not the English copied over', () => {
    for (const key of ['menu.shortages', 'shortages.title', 'shortages.noDelivery', 'projection.title', 'projection.series.short'])
      expect([key, /[؀-ۿ]/.test(String(get(ar, key)))]).toEqual([key, true])
  })

  it('no sentence proposes a quantity to buy or calls a shortfall negative stock', () => {
    for (const locale of [en]) {
      const text = JSON.stringify({ s: get(locale, 'shortages'), p: get(locale, 'projection') }).toLowerCase()
      expect(text).not.toMatch(/suggest|to buy|negative|promised/)
    }
  })
})

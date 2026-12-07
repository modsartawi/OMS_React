/**
 * oms 1049 — the test bench, the speed classes, the shadow differences and "why"'s additions speak English and Arabic: every key
 * the pages build from the server's codes (a method, a state, a figure, a speed class, a mode, a block) exists in both. The
 * en/ar mirror is `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { BENCH_METHODS, BENCH_STATES, SPEED_CLASSES } from '@/core/models/demand-planning-forecast'
import { BENCH_METRICS, VERDICT_SENTENCES } from './bench'
import { SHADOW_MODES } from './shadow-differences'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

describe('oms 1049 — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.bench',
      ...['title', 'subtitle', 'noOrder', 'assumption', 'goal', 'off', 'listSeparator'].map((k) => `bench.${k}`),
      ...['title', 'warehouse', 'choose', 'from', 'to', 'methods', 'warehousesFailed', 'refused', 'failed', 'go'].map((k) => `bench.start.${k}`),
      ...['warehouse', 'period', 'past', 'tooLong', 'methods'].map((b) => `bench.start.block.${b}`),
      'bench.refusal.history',
      'bench.result.noCategory',
      'bench.refusal.noHistory',
      ...BENCH_METHODS.map((m) => `bench.method.${m}`),
      ...BENCH_STATES.map((s) => `bench.state.${s}`),
      ...BENCH_METRICS.map((m) => `bench.metric.${m}`),
      ...VERDICT_SENTENCES.map((v) => `bench.verdict.${v}`),
      ...['title', 'same', 'method'].map((b) => `bench.better.${b}`),
      ...['started', 'warehouse', 'period', 'methods', 'by', 'state'].map((c) => `bench.runs.col.${c}`),
      ...SPEED_CLASSES.map((c) => `speedClass.label.${c}`),
      ...['class', 'items', 'stocked', 'units', 'value'].map((c) => `speedClass.col.${c}`),
      ...SHADOW_MODES.flatMap((m) => ['title', 'today', 'new'].map((k) => `comparison.shadow.${m}.${k}`)),
      ...['trial', 'on'].map((s) => `comparison.shadow.state.${s}`),
      ...['store', 'item', 'description', 'speedClass'].map((c) => `comparison.shadow.col.${c}`),
      'why.place.speedClass',
      ...['desktop', 'in-stock', 'fell-back'].map((u) => `why.forecast.used.${u}`),
      ...['desktop', 'in-stock'].map((u) => `why.forecast.other.${u}`),
      ...['ordered', 'shadow', 'byRule', 'onePack'].map((s) => `why.forecast.shelf.${s}`),
      'why.forecast.leftOut',
      'why.forecast.wouldLeaveOut',
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })

  it('a speed class is never called a grade or a health class (O26)', () => {
    for (const locale of [en, ar]) {
      const labels = Object.values((locale as { speedClass: { label: Record<string, string> } }).speedClass.label).join(' ').toLowerCase()
      expect(labels).not.toMatch(/grade|health|درجة|صحة/)
    }
  })
})

/**
 * oms 1030 — Why this quantity speaks English and Arabic: every key the page builds, from its own words and from the
 * server's codes (a setting, a scope, a rounding, a step, a gap, a line state), exists in both locales. The en/ar mirror
 * itself is `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { EXPECTED_STATES, ITEM_SCOPES, NO_LINE_REASONS, ROUND_TYPES, RULE_KINDS, RULE_ORIGINS, STORE_SCOPES } from '@/core/models/demand-planning-why'
import { DELIVERY_STATES } from '@/core/models/demand-planning-delivery'
import { OUTCOMES, REASONS } from '@/core/models/demand-planning'
import { STEP_KEYS, type LineState, type StepGap } from './why'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

const GAPS: StepGap[] = ['notCarried', 'desktopLine', 'notCounted']
const LINE_STATES: LineState[] = ['none', 'thisRun', 'otherRun', 'last']

describe('Why this quantity — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.why',
      ...['title', 'subtitle', 'store', 'item', 'day', 'explain', 'ask', 'loading', 'off', 'failedTitle', 'failed'].map((k) => `why.${k}`),
      ...['category', 'supplier', 'cluster', 'warehouses', 'unknown'].map((k) => `why.place.${k}`),
      ...LINE_STATES.map((s) => `why.line.${s}`),
      'why.steps.title',
      'why.steps.sold',
      'why.steps.field',
      ...STEP_KEYS.map((k) => `why.step.${k}`),
      ...GAPS.map((g) => `why.gap.${g}`),
      ...ROUND_TYPES.map((r) => `why.rounding.${r}`),
      ...['title', 'order', 'none', 'always', 'until'].map((k) => `why.settings.${k}`),
      ...['setting', 'value', 'setBy', 'rank', 'since', 'request'].map((c) => `why.settings.col.${c}`),
      'itemLists.imported',
      ...NO_LINE_REASONS.map((r) => `why.noLine.${r}`),
      ...EXPECTED_STATES.map((s) => `why.expected.${s}`),
      ...RULE_KINDS.map((k) => `why.kind.${k}`),
      ...STORE_SCOPES.map((s) => `why.storeScope.${s}`),
      ...ITEM_SCOPES.map((s) => `why.itemScope.${s}`),
      ...RULE_ORIGINS.map((o) => `why.origin.${o}`),
      ...['title', 'calculated', 'notJudged', 'units', 'document', 'delivery', 'issued', 'received', 'owed', 'expectedOn'].map((k) => `why.progress.${k}`),
      ...OUTCOMES.map((o) => `outcome.${o}`),
      ...REASONS.map((r) => `reason.${r}`),
      ...DELIVERY_STATES.map((s) => `delivery.state.${s}`),
      'order.col.why',
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})

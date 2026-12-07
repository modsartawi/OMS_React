/**
 * oms 1057 — `decisions` ships English and Arabic together, the Arabic mirroring the English keys exactly, and every key
 * the page builds from data (a tab, a kind, an action, a family, an outcome or result state, a not-measurable reason, a
 * figure) and the gate's sentences exist in both.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/decisions.json'
import ar from '@/locales/ar/decisions.json'
import {
  DECISION_ACTIONS,
  DECISION_FAMILIES,
  DECISION_KINDS,
  NOT_MEASURABLE_REASONS,
  OUTCOME_STATES,
  RESULT_STATES,
} from '@/core/models/business-decisions'
import { hasLocaleKey } from '@/core/test/locale'
import { FIGURE_KEYS, TAB_IDS } from './decisions'

const leaves = (node: unknown, prefix = ''): string[] =>
  typeof node !== 'object' || node === null ? [prefix] : Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))

describe('decisions — en and ar', () => {
  it('mirror each other', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it.each([en, ar])('hold every key the page builds', (locale) => {
    const keys = [
      ...TAB_IDS.map((id) => `tabs.${id}`),
      ...DECISION_KINDS.map((k) => `kind.${k}`),
      ...DECISION_ACTIONS.map((a) => `action.${a}`),
      ...DECISION_FAMILIES.map((f) => `family.${f}`),
      ...OUTCOME_STATES.map((s) => `outcome.state.${s}`),
      ...RESULT_STATES.map((s) => `result.state.${s}`),
      ...NOT_MEASURABLE_REASONS.map((r) => `notMeasurable.${r}`),
      'notMeasurable.unknown',
      ...FIGURE_KEYS.map((f) => `figure.${f}`),
      ...['mine', 'team'].map((tab) => `readingList.empty.${tab}`),
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((a) => `access.${a}`),
      'menu.decisions',
      'switchedOff',
      'refusal.period',
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('the Arabic is Arabic, not a copy of the English', () => {
    const enLeaves = leaves(en)
    const same = enLeaves.filter((k) => k !== 'readingList.listSeparator').filter((k) => {
      const at = (b: unknown) => k.split('.').reduce<unknown>((n, p) => (n as Record<string, unknown>)[p], b)
      return at(en) === at(ar)
    })
    expect(same).toEqual([])
  })
})

/**
 * oms 1033 — the change-request pages speak English and Arabic: every key the pages build from the server's codes (a tab,
 * a kind, an action, a state, an effect state, a refusal, a reading, a note) exists in both locales. The en/ar mirror is
 * `i18n-keys.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/demand-planning-runs.json'
import ar from '@/locales/ar/demand-planning-runs.json'
import { CHANGE_ACTIONS, CHANGE_KINDS, CHANGE_STATES, MEASURE_NOTES, MEASURE_READINGS, MEASURE_STATUSES } from '@/core/models/demand-planning-changes'
import { CHANGE_TABS, type DecisionRefusal, type EffectStatus, type NoDecision } from './changes'

const has = (locale: unknown, key: string) =>
  typeof key.split('.').reduce<unknown>((n, part) => (n as Record<string, unknown> | undefined)?.[part], locale) === 'string'

const EFFECT_STATUSES: EffectStatus[] = ['done', 'failed', 'computing', 'notComputed']
const NO_DECISIONS: Exclude<NoDecision, 'decided'>[] = ['author', 'noGrant', 'noGrantAbove']
const REFUSALS: DecisionRefusal[] = ['decided', 'own', 'reason', 'notFound', 'grant']
const FIGURES = ['net', 'unitsAdded', 'unitsRemoved', 'valueAdded', 'valueRemoved', 'storesMore', 'storesLess', 'storesUnchanged', 'storesWithoutRun']

describe('Change requests — the keys exist in both locales', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ])('%s', (_, locale) => {
    const keys = [
      'menu.changes',
      'masterChange.openRequest',
      ...['title', 'subtitle', 'tabsLabel', 'loading', 'off', 'failedTitle', 'failed', 'empty', 'by', 'changeOf', 'period', 'always', 'noEnd'].map(
        (k) => `changes.${k}`,
      ),
      ...['percent', 'listAdd', 'listRemove', 'net'].map((k) => `changes.${k}`),
      ...CHANGE_TABS.flatMap((tab) => [`changes.tab.${tab}`, `changes.hint.${tab}`]),
      ...CHANGE_KINDS.map((k) => `changes.kind.${k}`),
      ...CHANGE_ACTIONS.map((a) => `changes.action.${a}`),
      ...EFFECT_STATUSES.filter((s) => s !== 'done').map((s) => `changes.effectState.${s}`),
      ...['request', 'change', 'what', 'where', 'period', 'value', 'effect', 'asked', 'decided', 'effectiveDay', 'stores', 'sales', 'stockDays', 'reading'].map(
        (c) => `changes.col.${c}`,
      ),
      ...MEASURE_STATUSES.map((s) => `changes.measured.status.${s}`),
      ...[...MEASURE_READINGS, 'failed', ...MEASURE_NOTES.map((n) => `note.${n}`)].map((r) => `changes.measured.reading.${r}`),
      ...['unknown', 'points', 'stores', 'detail', 'windows'].map((k) => `changes.measured.${k}`),
      ...['title', 'subtitle', 'back', 'loading', 'failedTitle', 'failed', 'heading', 'reason', 'asked', 'by', 'approver', 'stores', 'refusalReason', 'rules'].map(
        (k) => `change.${k}`,
      ),
      ...CHANGE_STATES.map((s) => `change.state.${s}`),
      ...['approved', 'refused'].map((s) => `change.decidedLabel.${s}`),
      ...['end', 'change'].map((a) => `change.target.${a}`),
      ...['title', 'recompute', 'recomputing', 'computing', 'notComputed', 'failedTitle', 'failedNoReason', 'recomputeFailed', 'warehouse', 'warehouseNone', 'sampled', 'computed'].map(
        (k) => `change.effect.${k}`,
      ),
      ...FIGURES.map((f) => `change.effect.${f}`),
      ...['title', 'approve', 'approving', 'refuse', 'refusing', 'reason', 'reasonNeeded', 'send', 'cancel', 'failedTitle', 'approvedToast', 'refusedToast', 'decidedElsewhere'].map(
        (k) => `change.decision.${k}`,
      ),
      ...NO_DECISIONS.map((n) => `change.decision.no.${n}`),
      ...REFUSALS.map((r) => `change.decision.refusal.${r}`),
    ]
    for (const key of keys) expect([key, has(locale, key)]).toEqual([key, true])
  })
})

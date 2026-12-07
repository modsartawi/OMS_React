/**
 * oms 934 — `price-command-center` ships English and Arabic together, the Arabic mirroring the English keys exactly, and
 * every key the screen builds from data (a tab, a state, a status, a dismissal reason or problem) and the gate's sentences
 * exist in both. The glossary holds: price alert, product match, competitor price — never "notification" or "mapping".
 */
import { describe, expect, it } from 'vitest'
import en from '@/locales/en/price-command-center.json'
import ar from '@/locales/ar/price-command-center.json'
import { hasLocaleKey } from '@/core/test/locale'
import { ALERT_STATES } from './alerts'
import { TAB_IDS } from './tabs'
// Feed health (939)
import { PRICE_SOURCES } from '@/core/models/price-watch'
import { RUN_STATES } from './feed-health'
import { INDEX_GRAINS, INDEX_PERIODS, INDEX_TONES, PRICE_BASES } from './index-tab' // Index (938)
// Protected (1055)
import { PROTECTED_SCOPES } from '@/core/models/price-watch-protected'
import { ENTRY_STANDINGS, PROTECTED_VIEWS, REFUSALS } from './protected'
// Decisions around an alert (1054)
import { HISTORY_DECISIONS, HISTORY_RESULT_STATES, HISTORY_ROLES, NOT_MEASURABLE_REASONS } from '@/core/models/price-watch'
import { GAP_CLOSERS, PRICE_SET_STATES } from './decisions'

const leaves = (node: unknown, prefix = ''): string[] =>
  typeof node !== 'object' || node === null ? [prefix] : Object.entries(node).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k))

describe('price-command-center — en and ar', () => {
  it('mirror each other', () => {
    expect(leaves(ar).sort()).toEqual(leaves(en).sort())
  })

  it.each([en, ar])('hold every key the screen builds', (locale) => {
    const keys = [
      ...TAB_IDS.map((id) => `tabs.${id}`),
      ...ALERT_STATES.map((s) => `alerts.state.${s}`),
      ...['OPEN', 'ACCEPTED', 'DISMISSED', 'RESOLVED', 'unknown'].map((s) => `alerts.status.${s}`),
      ...['mine', 'all'].map((s) => `alerts.scope.${s}`),
      ...['mine', 'all'].map((s) => `alerts.empty.${s}`),
      // 1054: the dismissal reasons come from the server, named by it in both languages — no key per reason.
      ...['loading', 'failed'].flatMap((s) => [`dismiss.reasons.${s}`, `dismiss.reasons.${s}Hint`]),
      ...['reasonRequired', 'noteRequired', 'noteTooLong'].map((p) => `dismiss.problem.${p}`),
      ...['checking', 'deniedTitle', 'deniedHint', 'unreachableTitle', 'unreachableHint'].map((a) => `access.${a}`),
      // Feed health (939)
      ...PRICE_SOURCES.flatMap((s) => [`feedHealth.source.${s}`, `feedHealth.change.whose.${s}`, `feedHealth.change.other.${s}`]),
      ...RUN_STATES.map((s) => `feedHealth.runState.${s}`),
      ...['DAILY', 'INTRADAY', 'MANUAL'].map((p) => `feedHealth.pass.${p}`),
      ...['ok', 'running', 'failures', 'error'].map((s) => `feedHealth.job.state.${s}`),
      // Index (938)
      ...INDEX_TONES.map((tone) => `index.tone.${tone}`),
      ...PRICE_BASES.flatMap((b) => [`index.basis.${b}`, `index.basisHint.${b}`]),
      ...INDEX_PERIODS.map((p) => `index.period.${p}`),
      ...INDEX_GRAINS.map((g) => `index.trend.grain.${g}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  // 936: the drill-down's keys built from data.
  it.each([en, ar])('hold every key the drill-down builds', (locale) => {
    const keys = [
      ...PRICE_SOURCES.map((s) => `drilldown.source.${s}`),
      ...['Exact', 'Comparable'].map((k) => `drilldown.kind.${k}`),
      ...['Barcode', 'Person'].map((m) => `drilldown.madeBy.${m}`),
      ...['competitorCheaper', 'weCheaper', 'level', 'none'].map((g) => `drilldown.gap.${g}`),
      ...['g', 'ml', 'piece'].map((b) => `drilldown.basis.${b}`),
      ...['basic', 'effective'].map((p) => `drilldown.series.ours.${p}`),
      ...['regular', 'offer'].map((p) => `drilldown.price.${p}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  // 1055: the Protected tab's keys built from data — every refusal and problem has words in both languages.
  it.each([en, ar])('hold every key the Protected tab builds', (locale) => {
    const keys = [
      ...PROTECTED_SCOPES.flatMap((s) => [`protectedList.scope.${s}`, `protectedList.form.scopeValue.${s}`, `protectedList.form.scopeValueHint.${s}`]),
      ...ENTRY_STANDINGS.map((s) => `protectedList.standing.${s}`),
      ...PROTECTED_VIEWS.flatMap((v) => [`protectedList.view.${v}`, `protectedList.empty.${v}`]),
      ...REFUSALS.map((r) => `protectedList.refusal.${r}`),
      ...['scopeValueRequired', 'reasonRequired', 'noteTooLong', 'required', 'notAfterToday', 'beyondLimit'].map((p) => `protectedList.problem.${p}`),
      ...['protect', 'renew', 'change', 'end'].map((k) => `protectedList.done.${k}`),
      ...['CONFIRM', 'CHANGE', 'DECLINE'].map((a) => `protectedList.offers.done.${a}`),
      ...['list', 'offers'].map((w) => `protectedList.switchedOff.${w}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  // 1054: the decisions around an alert — every state, reason, role and scope the server may send has words in both languages.
  it.each([en, ar])('hold every key the decisions around an alert build', (locale) => {
    const keys = [
      ...PRICE_SET_STATES.filter((s) => s !== 'gapClosedOnly').map((s) => `decisions.priceSet.state.${s}`),
      ...[...GAP_CLOSERS, 'unknown'].map((g) => `decisions.gapClosed.${g}`),
      ...[...NOT_MEASURABLE_REASONS, 'unknown'].map((r) => `decisions.measure.notMeasurable.${r}`),
      ...HISTORY_DECISIONS.map((d) => `decisions.history.decision.${d}`),
      ...HISTORY_RESULT_STATES.map((r) => `decisions.history.result.${r}`),
      ...HISTORY_ROLES.map((r) => `decisions.role.${r}`),
      ...['NO_DECISIONS', 'NO_GROUP'].map((e) => `decisions.history.empty.${e}`),
      ...PROTECTED_SCOPES.map((s) => `decisions.protected.scope.${s}`),
      ...['ACCEPTED', 'DISMISSED'].map((d) => `decisions.decision.${d}`),
    ]
    for (const key of keys) expect([key, hasLocaleKey(locale, key)]).toEqual([key, true])
  })

  it('speaks the glossary: never "notification" or "mapping"', () => {
    expect(JSON.stringify(en)).not.toMatch(/notification|mapping/i)
    expect(JSON.stringify(en)).toMatch(/price alert/)
    expect(JSON.stringify(en)).toMatch(/product match/)
    expect(JSON.stringify(en)).toMatch(/competitor price/i)
    expect(JSON.stringify(en)).toMatch(/price index/) // 938
    expect(JSON.stringify(en)).toMatch(/lowest-price score/) // 938
  })
})

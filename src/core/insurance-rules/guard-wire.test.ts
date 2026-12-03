/** oms 618 — the guard document as SIS.Rules reads it, and the editor's model of it (608's guesses reconciled). */
import { describe, expect, it } from 'vitest'
import { guardRuleIn, guardRuleOut, guardRulesetIn, guardRulesetOut, rulesetIn, rulesetOut } from './guard-wire'
import { eligibilityTests, type GuardCondition, type GuardRule } from './model'
import SEEDED from '../../../tools/insurance-coverage-seeded.json'

/** The phase-1 `quantity-cap` template's rule body, as HQ seeds it (SQL 035). */
const QUANTITY_CAP = {
  name: { en: 'Quantity cap per period', ar: 'حد الكمية خلال فترة' },
  folder: 'History',
  when: [{ check: 'history', match: 'list:glp1', windowDays: 28, measure: 'quantity', atLeast: 5, includeThisLine: true }],
  then: [{ effect: 'guard', severity: 'OVERRIDE', says: { en: '{count}', ar: '{count}' }, suggest: { maxQuantity: '{remaining}' } }],
}

describe('guard-wire', () => {
  it('a wire rule reads with its defaults and each list it names bound as a filter under the list id', () => {
    const rule = guardRuleIn(QUANTITY_CAP)
    expect(rule.filters).toEqual([{ id: 'glp1', list: 'glp1' }])
    expect(rule.onUnknown).toBe('none')
    expect(rule.id).toBe('')
    expect(rule.state).toBe('draft')
    expect(rule.when[0]).toMatchObject({ check: 'history', match: 'list:glp1' })
  })

  it('an editor rule is written without filters, every alias resolved to its list', () => {
    const rule = {
      ...guardRuleIn(QUANTITY_CAP),
      id: 'G-003',
      filters: [{ id: 'items', list: 'glp1' }],
      when: [
        { check: 'history', match: 'list:items', windowDays: 28, measure: 'quantity', atLeast: 5, includeThisLine: true },
        { check: 'group', mode: 'all', conditions: [{ check: 'line', inList: 'items' }] },
      ],
    } as GuardRule
    const out = guardRuleOut(rule)
    expect(out).not.toHaveProperty('filters')
    expect(out.when).toEqual([
      { check: 'history', match: 'list:glp1', windowDays: 28, measure: 'quantity', atLeast: 5, includeThisLine: true },
      { check: 'group', mode: 'all', conditions: [{ check: 'line', inList: 'glp1' }] },
    ])
  })

  it('a fact block is the engine block of its scope, `below` is `under`, noneOf is anyOf under not', () => {
    const rule = {
      ...guardRuleIn({}),
      when: [
        { check: 'fact', path: '$patient.age', op: 'atLeast', value: 65 },
        { check: 'fact', path: '$eligibility.benefit[66].copayPct', op: 'below', value: 20 },
        { check: 'fact', path: '$request.channel', op: 'noneOf', value: ['oms'] },
        { check: 'line', field: 'daysSupply', below: 30 },
      ],
    } as GuardRule
    expect(guardRuleOut(rule).when).toEqual([
      { check: 'patient', field: 'age', atLeast: 65 },
      { check: 'eligibility', field: 'benefit[66].copayPct', under: 20 },
      { check: 'request', field: 'channel', anyOf: ['oms'], not: true },
      { check: 'line', field: 'daysSupply', under: 30 },
    ])
  })

  it('reads the engine blocks back into the editor’s, and keeps what it cannot draw as the engine wrote it', () => {
    const rule = guardRuleIn({
      when: [
        { check: 'patient', field: 'age', atLeast: 65 },
        { check: 'line', field: 'daysSupply', under: 30 },
        { check: 'patient', field: 'age', above: 18, under: 65 },
        { check: 'eligibility', field: 'coverage.periodEnd', before: 'today+30' },
      ],
    })
    expect(rule.when).toEqual([
      { check: 'fact', path: '$patient.age', op: 'atLeast', value: 65 },
      { check: 'line', field: 'daysSupply', below: 30 },
      { check: 'patient', field: 'age', above: 18, under: 65 },
      { check: 'eligibility', field: 'coverage.periodEnd', before: 'today+30' },
    ])
    // …and round-trips byte for byte.
    expect(guardRuleOut(rule).when).toEqual([
      { check: 'patient', field: 'age', atLeast: 65 },
      { check: 'line', field: 'daysSupply', under: 30 },
      { check: 'patient', field: 'age', above: 18, under: 65 },
      { check: 'eligibility', field: 'coverage.periodEnd', before: 'today+30' },
    ])
  })

  it('a formula is text in the editor and the operator-first array on the wire', () => {
    const rule = guardRuleIn({ when: [{ check: 'formula', expr: ['>', '$patient.age', 65] }] })
    expect(rule.when[0]).toEqual({ check: 'formula', formula: 'patient.age > 65' })
    expect((guardRuleOut(rule).when as unknown[])[0]).toEqual({ check: 'formula', expr: ['>', '$patient.age', 65] })
  })

  it('a document defaults its lists’ filter parts and keeps its root fields', () => {
    const doc = guardRulesetIn({ schema: 1, kind: 'guard', revision: 3, nonIngredientList: 'nonIng', lists: [{ id: 'glp1', filters: [{ attributes: [{ field: 'ECode', anyOf: ['E1'] }] }] }], rules: [] })
    expect(doc.lists[0]).toMatchObject({ id: 'glp1', name: { en: '', ar: '' }, include: [], exclude: [], filters: [{ articles: [], categories: [], attributes: [{ field: 'ECode', anyOf: ['E1'] }] }] })
    expect(guardRulesetOut(doc)).toMatchObject({ revision: 3, nonIngredientList: 'nonIng' })
  })

  it('a category / coverage document rides the same block codec', () => {
    const doc = rulesetIn<{ rules: { when: unknown[] }[] }>({ kind: 'coverage', rules: [{ id: 'C-1', when: [{ check: 'patient', field: 'age', atLeast: 60 }], then: [] }] })
    expect(doc.rules[0].when[0]).toEqual({ check: 'fact', path: '$patient.age', op: 'atLeast', value: 60 })
    expect(rulesetOut(doc)).toEqual({ kind: 'coverage', rules: [{ id: 'C-1', when: [{ check: 'patient', field: 'age', atLeast: 60 }], then: [] }] })
  })

  // oms 674: the coverage line as BackOffice SQL 059 + 060 publish it (`tools/insurance-coverage-seeded.json`).
  it('the seeded coverage document writes every rule back byte for byte', () => {
    const doc = rulesetIn<{ rules: { id: string; when: unknown[] }[] }>(SEEDED)
    expect(JSON.stringify(rulesetOut(doc).rules)).toBe(JSON.stringify(SEEDED.rules))
    // C-ELITE's eligibility test is the editor's fact on `$eligibility.<field>`, its item lists `line` blocks as written.
    expect(doc.rules.find((r) => r.id === 'C-ELITE')!.when[1]).toEqual({ check: 'fact', path: '$eligibility.benefit[13/day].benefit', op: 'atLeast', value: 10000 })
    expect(doc.rules.find((r) => r.id === 'A01-NO-CONTRACT')!.when).toEqual([{ check: 'line', inList: 'a01-no-contract' }])
  })

  it('an eligibility block with another test stays an eligibility block, typed, and goes back unchanged', () => {
    const when: GuardCondition[] = [
      { check: 'eligibility', field: 'benefit[13/day].benefit', atMost: 500 },
      { check: 'eligibility', field: 'benefit[13/day].benefit', atLeast: 100, unit: 'SAR', not: true },
      { check: 'eligibility', field: 'coverage.active', is: true },
    ]
    const doc = rulesetIn<{ rules: { when: GuardCondition[] }[] }>({ kind: 'coverage', rules: [{ id: 'C-1', when, then: [] }] })
    expect(doc.rules[0].when).toEqual(when)
    expect(doc.rules[0].when.map((c) => (c.check === 'eligibility' ? eligibilityTests(c) : []))).toEqual([['atMost'], ['atLeast'], ['is']])
    expect(JSON.stringify((rulesetOut(doc).rules as unknown[])[0])).toBe(JSON.stringify({ id: 'C-1', when, then: [] }))
  })
})

describe('a supply\'s per-list share through the draft codec (ticket 3952)', () => {
  it('GET → editor → PUT keeps consumedBelowFor exactly as HQ sent it', () => {
    const block = { check: 'supply', match: 'sameKind', consumedBelow: 0.8, consumedBelowFor: [{ list: 'controlled', value: 0.9 }], accumulate: { surplusDays: 10, overDays: 90 }, unknownSupply: { assumeDays: 30 } }
    const doc = { schema: 1, kind: 'guard', revision: 4, lists: [], rules: [{ id: 'G-801', name: { en: 'Refill', ar: 'صرف' }, folder: 'History', when: [block], then: [] }] }
    const out = guardRulesetOut(guardRulesetIn(doc)) as { rules: { when: unknown[] }[] }
    expect(out.rules[0].when[0]).toEqual(block)
  })
})

describe('a published guard document keeps its schema (2026-12-03)', () => {
  it('reads schema 2 as 2 and sends it back as 2', () => {
    // HQ publishes schema 2 (fields, fact scopes). Read as 1, the Approvals checks refused all 19 rules of version 1.
    const doc = guardRulesetIn({ schema: 2, kind: 'guard', revision: 0, fields: [], lists: [], rules: [] })
    expect(doc.schema).toBe(2)
    expect(guardRulesetOut(doc).schema).toBe(2)
  })

  it('reads a missing or unknown schema as 1', () => {
    expect(guardRulesetIn({ kind: 'guard', rules: [] }).schema).toBe(1)
    expect(guardRulesetIn({ schema: 'x', kind: 'guard', rules: [] }).schema).toBe(1)
  })
})


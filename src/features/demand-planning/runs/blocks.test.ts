/**
 * oms 1031 (BackOffice 4727 / 4728 / 4730): the rules of the Blocks and uplifts page. Pure: the state each row shows, the
 * rows a waiting change request adds, and the form's checks and the proposal it sends.
 */
import { describe, expect, it } from 'vitest'
import type { DpRule } from '@/core/models/demand-planning-blocks'
import type { DpChangeRequest } from '@/core/models/demand-planning-changes'
import { permissionsOf } from '@/core/permissions'
import { canOpenDemandPlanning, canProposeMasters } from './access'
import { blocksQuery, draftErrors, EMPTY_DRAFT, endedParams, endedRows, proposalOf, ruleRows, ruleState, waitingRows, type RuleDraft } from './blocks'

const rule = (over: Partial<DpRule> = {}): DpRule => ({
  ruleId: '01RULE',
  kind: 'Block',
  storeScope: 'store',
  storeKey: 'B001',
  itemScope: 'item',
  itemKey: '100200',
  fromDate: '2026-12-01T00:00:00',
  toDate: '9999-12-31T00:00:00',
  value: 0,
  reason: 'recall',
  origin: 'request',
  createdBy: 'ali',
  addedTime: '2026-12-01T09:00:00',
  requestId: '',
  ...over,
})

const DAY = '2026-12-04'

describe('ruleState — what the State column says', () => {
  it('a rule with no end, started lately, is in force', () => {
    expect(ruleState(rule(), DAY)).toEqual({ state: 'inForce' })
  })

  it('a rule whose last day is in the seven days from the day ends in N days (0 = today)', () => {
    expect(ruleState(rule({ toDate: '2026-12-04T00:00:00' }), DAY)).toEqual({ state: 'ending', days: 0 })
    expect(ruleState(rule({ toDate: '2026-12-10T00:00:00' }), DAY)).toEqual({ state: 'ending', days: 6 })
    expect(ruleState(rule({ toDate: '2026-12-11T00:00:00' }), DAY)).toEqual({ state: 'inForce' })
  })

  it('a block with no end in force 90 days or more is to review; at 89 days it is not', () => {
    expect(ruleState(rule({ fromDate: '2026-09-05T00:00:00' }), DAY)).toEqual({ state: 'review' })
    expect(ruleState(rule({ fromDate: '2026-09-06T00:00:00' }), DAY)).toEqual({ state: 'inForce' })
    // An imported block is "since always" (1900-01-01): to review.
    expect(ruleState(rule({ fromDate: '1900-01-01T00:00:00', origin: 'imported' }), DAY)).toEqual({ state: 'review' })
  })

  it('an uplift is never to review', () => {
    expect(ruleState(rule({ kind: 'Uplift', value: 15, fromDate: '1900-01-01T00:00:00' }), DAY)).toEqual({ state: 'inForce' })
  })
})

describe('ruleRows — a server rule as the grid reads it', () => {
  it('days as yyyy-MM-dd, the open ends blank, the raise only for an uplift', () => {
    const [block] = ruleRows([rule({ fromDate: '1900-01-01T00:00:00' })], DAY)
    expect(block).toMatchObject({ id: '01RULE', kind: 'Block', from: '', to: '', raise: null, state: 'review', requestId: '' })
    const [uplift] = ruleRows([rule({ ruleId: '01UP', kind: 'Uplift', value: 15, toDate: '2026-12-31T00:00:00' })], DAY)
    expect(uplift).toMatchObject({ id: '01UP', from: '2026-12-01', to: '2026-12-31', raise: 15, state: 'inForce' })
  })
})

describe('waitingRows — a waiting request shows its rules as waiting approval, with the request', () => {
  const request = (over: Partial<DpChangeRequest> = {}): DpChangeRequest => ({
    requestId: '01REQ',
    changeKind: 'Block',
    action: 'add',
    state: 'waiting',
    reason: 'recall',
    storesInScope: 1,
    approver: 'lead',
    targetRuleId: '',
    endDate: '0001-01-01T00:00:00',
    createdBy: 'ali',
    addedTime: '2026-12-04T10:00:00',
    decidedBy: '',
    decidedTime: '0001-01-01T00:00:00',
    refusalReason: '',
    rules: [rule({ ruleId: '01NEW', requestId: '01REQ' })],
    target: null,
    ...over,
  })

  it('a block or uplift request: its rules, waiting, each linked to the request', () => {
    const rows = waitingRows([request(), request({ requestId: '01UPQ', changeKind: 'Uplift', rules: [rule({ ruleId: '01U', kind: 'Uplift', value: 10, requestId: '01UPQ' })] })])
    expect(rows.map((r) => [r.id, r.kind, r.state, r.requestId])).toEqual([
      ['01NEW', 'Block', 'waiting', '01REQ'],
      ['01U', 'Uplift', 'waiting', '01UPQ'],
    ])
  })

  it("another kind's request (list, setting, activity) is not this page's; nor a decided one", () => {
    expect(waitingRows([request({ changeKind: 'List' }), request({ changeKind: 'Setting' }), request({ state: 'approved' })])).toEqual([])
  })

  it('an end request shows its target, waiting, ending on the asked day', () => {
    const rows = waitingRows([
      request({ action: 'end', rules: [], targetRuleId: '01OLD', endDate: '2026-12-20T00:00:00', target: rule({ ruleId: '01OLD' }) }),
    ])
    expect(rows).toEqual([expect.objectContaining({ id: '01OLD', state: 'waiting', requestId: '01REQ', to: '2026-12-20' })])
  })
})

describe('the form — a block needs a reason; an uplift a percentage and an end date', () => {
  const block: RuleDraft = { ...EMPTY_DRAFT, kind: 'Block', itemScope: 'item', itemKey: '100200', storeScope: 'store', storeKey: 'b001', from: DAY, reason: 'recall' }
  const uplift: RuleDraft = { ...block, kind: 'Uplift', percent: '15', to: '2026-12-31', reason: 'Ramadan' }

  it('a complete block and a complete uplift have no errors', () => {
    expect(draftErrors(block)).toEqual([])
    expect(draftErrors(uplift)).toEqual([])
  })

  it('a block without a reason is refused; a blank one too', () => {
    expect(draftErrors({ ...block, reason: '   ' })).toEqual(['reason'])
  })

  it('an uplift without a percentage, or with none above zero, is refused', () => {
    expect(draftErrors({ ...uplift, percent: '' })).toEqual(['percent'])
    expect(draftErrors({ ...uplift, percent: '0' })).toEqual(['percent'])
    expect(draftErrors({ ...uplift, percent: 'abc' })).toEqual(['percent'])
  })

  it('an uplift without an end date is refused; a block may have none', () => {
    expect(draftErrors({ ...uplift, to: '' })).toEqual(['to'])
    expect(draftErrors({ ...block, to: '' })).toEqual([])
  })

  it('a last day before the first, a missing key, or a cluster that is not a number', () => {
    expect(draftErrors({ ...block, to: '2026-12-03' })).toEqual(['to'])
    expect(draftErrors({ ...block, itemKey: ' ' })).toEqual(['itemKey'])
    expect(draftErrors({ ...block, storeKey: '' })).toEqual(['storeKey'])
    expect(draftErrors({ ...block, storeScope: 'cluster', storeKey: 'A' })).toEqual(['storeKey'])
    expect(draftErrors({ ...block, storeScope: 'all', storeKey: '' })).toEqual([])
    expect(draftErrors({ ...block, from: '' })).toEqual(['from'])
  })

  it('the proposal: one rule, added; no end is null; the raise only for an uplift; all stores have no key', () => {
    expect(proposalOf({ ...block, storeScope: 'all', storeKey: 'B001' })).toEqual({
      action: 'add',
      reason: 'recall',
      rules: [{ kind: 'Block', storeScope: 'all', storeKey: '', itemScope: 'item', itemKey: '100200', fromDate: DAY, toDate: null, value: 0 }],
    })
    expect(proposalOf(uplift).rules[0]).toEqual({
      kind: 'Uplift',
      storeScope: 'store',
      storeKey: 'B001',
      itemScope: 'item',
      itemKey: '100200',
      fromDate: DAY,
      toDate: '2026-12-31',
      value: 15,
    })
  })
})

describe('blocksQuery — the tab, the page and the filters read back off the address', () => {
  it('defaults: in force, page 1, no filters', () => {
    expect(blocksQuery('')).toEqual({ tab: 'inForce', kind: 'Block', page: 1, store: '', item: '' })
  })

  it('a known tab and kind are kept; anything else falls back', () => {
    expect(blocksQuery('tab=review&page=3&store=B001&item=100200')).toEqual({ tab: 'review', kind: 'Block', page: 3, store: 'B001', item: '100200' })
    expect(blocksQuery('tab=ended&kind=Uplift&store=B001')).toEqual({ tab: 'ended', kind: 'Uplift', page: 1, store: 'B001', item: '' })
    expect(blocksQuery('tab=over&kind=Uplift')).toEqual({ tab: 'inForce', kind: 'Uplift', page: 1, store: '', item: '' })
    expect(blocksQuery('kind=List&page=-2')).toEqual({ tab: 'inForce', kind: 'Block', page: 1, store: '', item: '' })
  })
})

// BackOffice review fix 7: `GET Masters/Rules?kind=Block|Uplift&ended=true` — the rules that ended before the day, the same
// answer as the cover settings' list.
describe('the Ended tab — blocks or uplifts that ended before the day', () => {
  it('asks the rules list for one kind, ended before the day, the filters on the rule’s own keys, a page', () => {
    expect(endedParams({ tab: 'ended', kind: 'Uplift', page: 2, store: 'B001', item: '' }, DAY, 200)).toEqual({
      kind: 'Uplift',
      ended: true,
      day: DAY,
      storeKey: 'B001',
      page: 2,
      pageSize: 200,
    })
    expect(endedParams({ tab: 'ended', kind: 'Block', page: 1, store: '', item: '100200' }, DAY, 200)).toEqual({
      kind: 'Block',
      ended: true,
      day: DAY,
      itemKey: '100200',
      page: 1,
      pageSize: 200,
    })
  })

  it('an ended rule reads ended, with its last day and its request', () => {
    const [row] = endedRows([rule({ toDate: '2026-11-30T00:00:00', requestId: '01REQ' })])
    expect(row).toMatchObject({ state: 'ended', days: null, to: '2026-11-30', requestId: '01REQ' })
  })
})

describe('the grants — the page on the view grant, the form on the propose grant', () => {
  it('without the view grant the page is hidden; the propose grant alone opens no page', () => {
    expect(canOpenDemandPlanning(permissionsOf({ screens: [] }))).toBe(false)
    expect(canOpenDemandPlanning(permissionsOf({ screens: ['DemandPlanningMasters:01'] }))).toBe(false)
  })

  it('the form is shown only with DemandPlanningMasters:01 (the approve grants do not propose)', () => {
    expect(canProposeMasters(permissionsOf({ screens: ['DemandPlanning:03'] }))).toBe(false)
    expect(canProposeMasters(permissionsOf({ screens: ['DemandPlanning:03', 'DemandPlanningMasters:02', 'DemandPlanningMasters:06'] }))).toBe(false)
    expect(canProposeMasters(permissionsOf({ screens: ['DemandPlanning:03', 'DemandPlanningMasters:01'] }))).toBe(true)
  })
})

/**
 * oms 1033 (BackOffice 4730, 4731, 4734): the change-request pages' rules — who may decide, when the effect is polled,
 * what a refusal needs, what a refused decision means, each request's row, and the measured reading.
 */
import { describe, expect, it } from 'vitest'
import type { DpChangeEffect, DpChangeRequest, DpRequestRule } from '@/core/models/demand-planning-changes'
import { ApiError } from '@/core/api'
import type { DpChangeMeasure } from '@/core/models/demand-planning-changes'
import { changeHref, changesQuery, changesSearch, decisionRefusal, measuredRow, requestRow, decisionRights, EFFECT_POLL_MS, effectPollMs, effectView, refusalError } from './changes'

const rule = (over: Partial<DpRequestRule> = {}): DpRequestRule => ({
  ruleId: '01RULE',
  kind: 'Uplift',
  storeScope: 'cluster',
  storeKey: '3',
  itemScope: 'category',
  itemKey: 'C10',
  fromDate: '2026-12-10T00:00:00',
  toDate: '2026-12-31T00:00:00',
  value: 20,
  reason: 'Ramadan',
  origin: 'request',
  createdBy: 'ali',
  addedTime: '2026-12-04T10:00:00',
  requestId: '01REQ',
  ...over,
})

const effect = (over: Partial<DpChangeEffect> = {}): DpChangeEffect => ({
  state: 'done',
  error: '',
  day: '2026-12-04T00:00:00',
  computedTime: '2026-12-04T10:01:00',
  attempts: 1,
  unitsWithout: 1000,
  unitsWith: 1240,
  unitsAdded: 260,
  unitsRemoved: 20,
  valueAdded: 1300.5,
  valueRemoved: 40,
  storesInScope: 126,
  storesComputed: 126,
  storesMore: 90,
  storesLess: 6,
  storesUnchanged: 28,
  storesWithoutRun: 2,
  warehouseUnitsAdded: 260,
  warehouseUnitsHeld: 195,
  warehouseShare: 0.75,
  sampled: false,
  ...over,
})

const request = (over: Partial<DpChangeRequest> = {}): DpChangeRequest => ({
  requestId: '01REQ',
  changeKind: 'Uplift',
  action: 'add',
  state: 'waiting',
  reason: 'Ramadan',
  storesInScope: 126,
  approver: 'lead',
  targetRuleId: '',
  endDate: '0001-01-01T00:00:00',
  createdBy: 'ali',
  addedTime: '2026-12-04T10:00:00',
  decidedBy: '',
  decidedTime: '0001-01-01T00:00:00',
  refusalReason: '',
  rules: [rule()],
  target: null,
  effect: effect(),
  ...over,
})

const lead = { user: 'sara', canApprove: true, canApproveAbove: false }
const manager = { user: 'sara', canApprove: true, canApproveAbove: true }

describe('decisionRights — approve and refuse only with the grant of the level, never to the author', () => {
  it('a lead decides a waiting lead-level request of someone else', () => {
    expect(decisionRights(request(), lead)).toEqual({ canDecide: true, why: null })
  })

  it('without the approve grant nobody decides', () => {
    expect(decisionRights(request(), { ...lead, canApprove: false })).toEqual({ canDecide: false, why: 'noGrant' })
  })

  it('a category-level request needs 06; 02 alone is not enough', () => {
    expect(decisionRights(request({ approver: 'category' }), lead)).toEqual({ canDecide: false, why: 'noGrantAbove' })
    expect(decisionRights(request({ approver: 'category' }), manager)).toEqual({ canDecide: true, why: null })
  })

  // Spec 4715 D5 (review fix 3 on BackOffice): the routes no longer require 02 at the filter, so a category manager holding
  // only 06 decides both levels.
  it('a category manager holding only 06 decides a lead-level request and a category-level one', () => {
    const only06 = { user: 'sara', canApprove: false, canApproveAbove: true }
    expect(decisionRights(request(), only06)).toEqual({ canDecide: true, why: null })
    expect(decisionRights(request({ approver: 'category' }), only06)).toEqual({ canDecide: true, why: null })
  })

  it('the author never sees the buttons, whatever their grants and however the name is spelled', () => {
    expect(decisionRights(request(), { ...manager, user: 'ali' })).toEqual({ canDecide: false, why: 'author' })
    expect(decisionRights(request({ createdBy: 'ALI ' }), { ...manager, user: 'ali' })).toEqual({ canDecide: false, why: 'author' })
  })

  // The server stores the author clamped to 30 characters (`Dp.Clamp(user, 30)`, trimmed first) and refuses on that.
  it('the author with a name longer than 30 characters is still the author', () => {
    const long = '  Abdulrahman.Alsartawi.Pharmacy.Lead  '
    const stored = long.trim().slice(0, 30)
    expect(decisionRights(request({ createdBy: stored }), { ...manager, user: long })).toEqual({ canDecide: false, why: 'author' })
    expect(decisionRights(request({ createdBy: stored.toUpperCase() }), { ...manager, user: long })).toEqual({ canDecide: false, why: 'author' })
  })

  it('an unknown reader (no session yet) is never offered the decision', () => {
    expect(decisionRights(request(), { ...manager, user: '' })).toEqual({ canDecide: false, why: 'author' })
  })

  it('a decided request is decided: no buttons, for anyone', () => {
    expect(decisionRights(request({ state: 'approved', decidedBy: 'omar' }), manager)).toEqual({ canDecide: false, why: 'decided' })
    expect(decisionRights(request({ state: 'refused' }), manager)).toEqual({ canDecide: false, why: 'decided' })
  })
})

describe('effectPollMs — the page polls while the effect is waiting or running, and only then', () => {
  it.each(['waiting', 'running'])('a waiting request whose effect is %s is polled', (state) => {
    expect(effectPollMs(request({ effect: effect({ state }) }))).toBe(EFFECT_POLL_MS)
  })

  it.each(['done', 'failed'])('a %s effect is not polled', (state) => {
    expect(effectPollMs(request({ effect: effect({ state }) }))).toBe(false)
  })

  // BackOffice 4731 choice 9: a request decided before its effect was computed keeps a waiting effect the job never takes.
  it('a decided request is never polled, even with a waiting effect (it would wait forever)', () => {
    expect(effectPollMs(request({ state: 'approved', effect: effect({ state: 'waiting' }) }))).toBe(false)
  })

  it('a server older than 4731 (no effect) is not polled', () => {
    expect(effectPollMs(request({ effect: undefined }))).toBe(false)
  })
})

describe('effectView — what the request page says of its effect', () => {
  it('a computed effect: units added and removed, the net, value at cost, the stores, the warehouse share and the day', () => {
    expect(effectView(request())).toEqual({
      status: 'done',
      error: '',
      net: 240,
      unitsAdded: 260,
      unitsRemoved: 20,
      valueAdded: 1300.5,
      valueRemoved: 40,
      storesMore: 90,
      storesLess: 6,
      storesUnchanged: 28,
      storesWithoutRun: 2,
      storesComputed: 126,
      storesInScope: 126,
      sampled: false,
      warehousePercent: 75,
      day: '2026-12-04',
      computedAt: '2026-12-04 10:01',
    })
  })

  it('nothing added: no warehouse share (null, not zero)', () => {
    expect(effectView(request({ effect: effect({ unitsAdded: 0, warehouseShare: null }) })).warehousePercent).toBeNull()
  })

  it('a sample says on how many of how many stores', () => {
    expect(effectView(request({ effect: effect({ sampled: true, storesComputed: 50, storesInScope: 900 }) }))).toMatchObject({
      sampled: true,
      storesComputed: 50,
      storesInScope: 900,
    })
  })

  it('a failed computation carries the reason', () => {
    expect(effectView(request({ effect: effect({ state: 'failed', error: 'SAP did not answer' }) }))).toMatchObject({
      status: 'failed',
      error: 'SAP did not answer',
    })
  })

  it('waiting or running: computing', () => {
    expect(effectView(request({ effect: effect({ state: 'running' }) })).status).toBe('computing')
    expect(effectView(request({ effect: effect({ state: 'waiting' }) })).status).toBe('computing')
  })

  it('decided before it was computed: never computed, not "computing"', () => {
    expect(effectView(request({ state: 'refused', effect: effect({ state: 'waiting' }) })).status).toBe('notComputed')
    expect(effectView(request({ effect: null })).status).toBe('notComputed')
  })
})

describe('refusalError — a refusal cannot be sent without a reason', () => {
  it.each(['', '   ', '	'])('%j is no reason', (reason) => {
    expect(refusalError(reason)).toBe('reason')
  })

  it('any words are a reason', () => {
    expect(refusalError(' not this season ')).toBeNull()
  })
})

describe('decisionRefusal — what a refused decision means', () => {
  const refused = (code: string) => new ApiError('business', 'refused', 400, [{ errorCode: code, internalErrorCode: '', errorMessage: 'refused' }])

  it('DP-CR-DECIDED: someone else decided it while the page was open', () => {
    expect(decisionRefusal(refused('DP-CR-DECIDED'))).toBe('decided')
  })

  it.each([
    ['DP-CR-OWN-REQUEST', 'own'],
    ['DP-CR-REASON', 'reason'],
    ['DP-CR-NOT-FOUND', 'notFound'],
  ])('%s is %s', (code, why) => {
    expect(decisionRefusal(refused(code))).toBe(why)
  })

  it('a bare 403 (the category level without 06) is the grant', () => {
    expect(decisionRefusal(new ApiError('auth', 'forbidden', 403))).toBe('grant')
  })

  it('anything else is not a known refusal', () => {
    expect(decisionRefusal(refused('X'))).toBeNull()
    expect(decisionRefusal(new Error('boom'))).toBeNull()
  })
})

describe('changeHref — a request number opens its page', () => {
  it('the page of one request, its id whole', () => {
    expect(changeHref('01JREQ')).toBe('/demand-planning/changes/01JREQ')
    expect(changeHref('a/b')).toBe('/demand-planning/changes/a%2Fb')
  })
})

describe('changesQuery / changesSearch — the list page reads its tab and page off its address', () => {
  it('waiting is the default tab, page 1', () => {
    expect(changesQuery('')).toEqual({ tab: 'waiting', page: 1, failed: false })
  })

  it('reads every tab, and ignores an unknown one', () => {
    for (const tab of ['waiting', 'approved', 'refused', 'measured']) expect(changesQuery(`tab=${tab}`).tab).toBe(tab)
    expect(changesQuery('tab=mystery&page=0').tab).toBe('waiting')
    expect(changesQuery('tab=mystery&page=0').page).toBe(1)
  })

  it('the measured tab may list the failed measures instead', () => {
    expect(changesQuery('tab=measured&failed=1')).toEqual({ tab: 'measured', page: 1, failed: true })
  })

  it('round trips, leaving the defaults out', () => {
    expect(changesSearch({ tab: 'waiting', page: 1, failed: false })).toBe('')
    expect(changesSearch({ tab: 'approved', page: 3, failed: false })).toBe('tab=approved&page=3')
    expect(changesQuery(changesSearch({ tab: 'measured', page: 2, failed: true }))).toEqual({ tab: 'measured', page: 2, failed: true })
  })
})

describe('requestRow — a row: number, the change, where, the period, the effect on the next order, who asked', () => {
  it('an add reads its first rule: the place, the items, the period, the value', () => {
    expect(requestRow(request())).toEqual({
      id: '01REQ',
      kind: 'Uplift',
      action: 'add',
      rules: 1,
      storeScope: 'cluster',
      storeKey: '3',
      itemScope: 'category',
      itemKey: 'C10',
      from: '2026-12-10',
      to: '2026-12-31',
      value: 20,
      state: 'waiting',
      effect: 'done',
      net: 240,
      createdBy: 'ali',
      asked: '2026-12-04 10:00',
      decidedBy: '',
      decided: '',
      proposal: null,
    })
  })

  it('an end reads its target, its period ending on the asked day', () => {
    const target = rule({ ruleId: '01OLD', kind: 'Block', fromDate: '1900-01-01T00:00:00', toDate: '9999-12-31T00:00:00', requestId: '' })
    expect(requestRow(request({ action: 'end', rules: [], target, endDate: '2026-12-20T00:00:00' }))).toMatchObject({
      kind: 'Uplift',
      from: '',
      to: '2026-12-20',
      rules: 0,
    })
  })

  it('no end and since always read as empty, the page says "no end" and "always"', () => {
    expect(requestRow(request({ rules: [rule({ fromDate: '1900-01-01T00:00:00', toDate: '9999-12-31T00:00:00' })] }))).toMatchObject({ from: '', to: '' })
  })

  it('a decided request names who decided and when', () => {
    expect(requestRow(request({ state: 'refused', decidedBy: 'omar', decidedTime: '2026-12-05T08:30:00' }))).toMatchObject({
      state: 'refused',
      decidedBy: 'omar',
      decided: '2026-12-05 08:30',
      effect: 'done',
    })
  })

  it('an effect not computed has no net (null, not zero)', () => {
    expect(requestRow(request({ effect: effect({ state: 'running' }) }))).toMatchObject({ effect: 'computing', net: null })
  })
})

describe('measuredRow — sales and days of stock against peer stores, and the reading', () => {
  const measure = (over: Partial<DpChangeMeasure> = {}): DpChangeMeasure => ({
    status: 'measured',
    effectiveDay: '2026-10-01T00:00:00',
    beforeFrom: '2026-08-06T00:00:00',
    beforeTo: '2026-09-30T00:00:00',
    afterFrom: '2026-10-01T00:00:00',
    afterTo: '2026-11-25T00:00:00',
    measuredTime: '2026-11-30T02:00:00',
    scopeStores: 12,
    peerStores: 30,
    salesChangeScope: 0.3,
    salesChangePeers: 0.05,
    salesVsPeers: 0.25,
    stockDaysChangeScope: 0.1,
    stockDaysChangePeers: 0.08,
    stockDaysVsPeers: 0.02,
    reading: 'sold-more',
    note: '',
    attempts: 1,
    error: '',
    ...over,
  })

  it('the figures in whole percent points, the windows and the reading', () => {
    expect(measuredRow({ request: request({ state: 'approved' }), measure: measure() })).toMatchObject({
      id: '01REQ',
      effectiveDay: '2026-10-01',
      after: '2026-10-01 – 2026-11-25',
      scopeStores: 12,
      peerStores: 30,
      salesScope: 30,
      salesPeers: 5,
      salesVsPeers: 25,
      stockDaysVsPeers: 2,
      reading: 'sold-more',
    })
  })

  it('a window with no last day is its first day alone, never a dangling dash', () => {
    expect(measuredRow({ request: request(), measure: measure({ afterTo: '0001-01-01T00:00:00' }) })).toMatchObject({
      before: '2026-08-06 – 2026-09-30',
      after: '2026-10-01',
    })
  })

  it('a figure that cannot be told stays null, and the note is the reading', () => {
    expect(measuredRow({ request: request(), measure: measure({ salesVsPeers: null, stockDaysVsPeers: null, reading: '', note: 'no-peers', peerStores: 0 }) })).toMatchObject({
      salesVsPeers: null,
      stockDaysVsPeers: null,
      reading: 'note.no-peers',
    })
  })

  it('a failed measure reads failed, with its error', () => {
    expect(measuredRow({ request: request(), measure: measure({ status: 'failed', reading: '', error: 'analytics down' }) })).toMatchObject({
      reading: 'failed',
      error: 'analytics down',
    })
  })
})

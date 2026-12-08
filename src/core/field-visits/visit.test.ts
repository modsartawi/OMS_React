/**
 * oms 1061 (BackOffice spec 4966) — the visit on a phone, its pure rules: the screens (open points first, one per section,
 * the last screen), the progress bar, what ending names, the finding a score below the maximum needs, and that a visit of
 * an earlier day is read only.
 */
import { describe, expect, it } from 'vitest'
import type { FvItem, FvOpenPoint, FvSection, FvVisit } from '@/core/models/field-visits'
import {
  answerBlock,
  canEdit,
  endCheck,
  leaveBlockers,
  localDay,
  progressOf,
  scoresOf,
  startOrder,
  stepIndexOf,
  stepKeyOf,
  stepsOf,
  type FvDraft,
} from './visit'

const item = (itemKey: string, over: Partial<FvItem> = {}): FvItem => ({
  itemKey, sortOrder: 1, textEn: `Item ${itemKey}`, textAr: `بند ${itemKey}`, isCompulsory: false, maxScore: 5, score: null, finding: '',
  answeredBy: '', answeredTime: '0001-01-01T00:00:00', ...over,
})
const section = (sectionKey: string, items: FvItem[]): FvSection => ({ sectionKey, sortOrder: 1, nameEn: sectionKey, nameAr: sectionKey, items })
const point = (itemKey: string, over: Partial<FvOpenPoint> = {}): FvOpenPoint => ({
  pointId: `P-${itemKey}`, itemKey, store: 'P101', sectionKey: 'S1', textEn: '', textAr: '', state: 'Open', openedTime: '2026-11-01T10:00:00',
  ageDays: 37, lastScore: 1, lastFinding: 'Fridge at 11 °C', visitsSeen: 2, visitsSurvived: 1, storeDone: false, storeDoneNote: '', ...over,
})
const visit = (over: Partial<FvVisit> = {}): FvVisit => ({
  visitId: 'V1', store: 'P101', visitor: 'sup1', visitorLevel: 'SUPERVISOR', areaId: 'A1', areaName: 'Riyadh North', visitDay: '2026-12-08T00:00:00',
  state: 'Open', objective: '', startedTime: '2026-12-08T09:00:00', endedTime: '0001-01-01T00:00:00', closedBySystem: false, points: 0,
  maxPoints: 0, scorePercent: 0, answeredCount: 0, findingCount: 0, photoCount: 0, versionId: 'CV1', notes: '', canChange: true,
  scale: [0, 1, 3, 5],
  sections: [
    section('S1', [item('a', { isCompulsory: true }), item('b')]),
    section('S2', [item('c', { isCompulsory: true }), item('d', { maxScore: 3 })]),
  ],
  staff: null, photos: null, openPoints: null, ...over,
})
const TODAY = '2026-12-08'

describe('the screens', () => {
  it('one screen per section, then the last screen (staff, objective, notes, end)', () => {
    expect(stepsOf(visit())).toEqual([{ kind: 'section', index: 0 }, { kind: 'section', index: 1 }, { kind: 'last' }])
  })

  it('🚩 a store with open points starts on them; a point already closed is not shown', () => {
    const v = visit({ openPoints: [point('a'), point('b', { state: 'Closed' })] })
    expect(stepsOf(v)[0]).toEqual({ kind: 'points' })
    expect(stepsOf(visit({ openPoints: [point('b', { state: 'Closed' })] }))[0]).toEqual({ kind: 'section', index: 0 })
  })

  it('the scores offered are the scale up to the item’s maximum', () => {
    expect(scoresOf(visit(), item('x'))).toEqual([0, 1, 3, 5])
    expect(scoresOf(visit(), item('x', { maxScore: 3 }))).toEqual([0, 1, 3])
    // A maximum off the scale is still offered: the item can reach its full points.
    expect(scoresOf(visit(), item('x', { maxScore: 4 }))).toEqual([0, 1, 3, 4])
  })

  it('🚩 a screen is named by what it shows, so it stays put when the open points close at the end', () => {
    const withPoints = visit({ openPoints: [point('a')] })
    const closed = visit({ openPoints: [point('a', { state: 'Closed' })] })
    const key = stepKeyOf(withPoints, stepsOf(withPoints)[2])
    expect(key).toBe('section:S2')
    expect(stepsOf(closed)[stepIndexOf(closed, stepsOf(closed), key)]).toEqual({ kind: 'section', index: 1 })
    expect(stepIndexOf(closed, stepsOf(closed), 'points')).toBe(0)
    expect(stepIndexOf(closed, stepsOf(closed), 'last')).toBe(2)
  })
})

describe('the progress bar', () => {
  it('counts the items answered, a waiting answer counting as answered and a taken-back one as not', () => {
    const v = visit({ sections: [section('S1', [item('a', { score: 5 }), item('b', { score: 3, finding: 'x' }), item('c'), item('d')])] })
    expect(progressOf(v, {})).toEqual({ answered: 2, total: 4 })
    expect(progressOf(v, { c: { score: 5, finding: '' }, a: { score: null, finding: '' } })).toEqual({ answered: 2, total: 4 })
  })
})

describe('a score below the maximum needs a finding', () => {
  it('🚩 blocked without one, free with one; the maximum needs none', () => {
    expect(answerBlock({ score: 3, finding: '' }, 5)).toBe('finding')
    expect(answerBlock({ score: 0, finding: '   ' }, 5)).toBe('finding')
    expect(answerBlock({ score: 3, finding: 'Shelf labels missing' }, 5)).toBeNull()
    expect(answerBlock({ score: 5, finding: '' }, 5)).toBeNull()
    expect(answerBlock({ score: 3, finding: '' }, 3)).toBeNull()
    expect(answerBlock({ score: null, finding: '' }, 5)).toBeNull()
  })

  it('🚩 the screen cannot be left while one of its scores below the maximum has no finding, and names it', () => {
    const items = [item('a'), item('b'), item('d', { maxScore: 3 })]
    const drafts: Record<string, FvDraft> = { a: { score: 1, finding: '' }, b: { score: 3, finding: 'Dust on shelves' }, d: { score: 3, finding: '' } }
    expect(leaveBlockers(items, drafts).map((i) => i.itemKey)).toEqual(['a'])
    expect(leaveBlockers(items, {})).toEqual([])
  })
})

describe('ending', () => {
  it('🚩 names every compulsory item left unanswered, in checklist order', () => {
    const check = endCheck(visit(), {}, {})
    expect(check.compulsory.map((i) => i.itemKey)).toEqual(['a', 'c'])
    expect(check.optional).toBe(2)
    expect(check.canEnd).toBe(false)
  })

  it('an answer still waiting to be saved counts, but the end waits for it to be saved', () => {
    const answers = { a: { score: 5, finding: '' }, c: { score: 5, finding: '' } }
    const check = endCheck(visit(), answers, {}, 2)
    expect(check.compulsory).toEqual([])
    expect(check.unsaved).toBe(2)
    expect(check.canEnd).toBe(false)
  })

  it('a score below the maximum left without its finding stops the end too', () => {
    const v = visit({ sections: [section('S1', [item('a', { isCompulsory: true, score: 5 })])] })
    expect(endCheck(v, {}, { a: { score: 1, finding: '' } }).blocked.map((i) => i.itemKey)).toEqual(['a'])
    expect(endCheck(v, {}, {}).canEnd).toBe(true)
  })
})

describe('a visit of an earlier day is read only', () => {
  it('🚩 yesterday’s visit cannot be edited, even ended by its visitor and even if the server still says it can', () => {
    expect(canEdit(visit({ visitDay: '2026-12-07T00:00:00', state: 'Ended' }), TODAY)).toBe(false)
    expect(canEdit(visit({ visitDay: '2026-12-07T00:00:00', state: 'Open', canChange: true }), TODAY)).toBe(false)
  })

  it('today’s visit can be edited while the server takes changes; another’s, or one closed by the system, cannot', () => {
    expect(canEdit(visit(), TODAY)).toBe(true)
    expect(canEdit(visit({ state: 'Ended' }), TODAY)).toBe(true)
    expect(canEdit(visit({ canChange: false }), TODAY)).toBe(false)
    expect(canEdit(visit({ state: 'Ended', closedBySystem: true, canChange: false }), TODAY)).toBe(false)
  })

  it('today is the local calendar day, never the UTC one', () => {
    // 00:30 local on 9 December is still 8 December in UTC east of Greenwich; the local day wins.
    expect(localDay(new Date(2026, 11, 9, 0, 30))).toBe('2026-12-09')
  })
})

describe('start: the visitor’s stores, today’s planned ones first', () => {
  const stores = ['P300', 'P101', 'P205', 'P150'].map((store) => ({ store, areaId: 'A1', areaName: 'North', openVisitId: store === 'P150' ? 'V9' : '' }))
  const plan = [
    { planId: '1', visitor: 'sup1', day: '2026-12-08T00:00:00', store: 'P300' },
    { planId: '2', visitor: 'sup1', day: '2026-12-08T00:00:00', store: 'P205' },
    { planId: '3', visitor: 'sup1', day: '2026-12-09T00:00:00', store: 'P101' },
    // A store planned today that is no longer the visitor's is not offered.
    { planId: '4', visitor: 'sup1', day: '2026-12-08T00:00:00', store: 'P999' },
  ]

  it('🚩 today’s planned stores first, then the rest by code; each says whether it is planned and its open visit', () => {
    const order = startOrder(stores, plan, TODAY)
    expect(order.map((s) => s.store)).toEqual(['P205', 'P300', 'P101', 'P150'])
    expect(order.map((s) => s.plannedToday)).toEqual([true, true, false, false])
    expect(order.find((s) => s.store === 'P150')?.openVisitId).toBe('V9')
  })

  it('no plan read: the stores by code', () => {
    expect(startOrder(stores, undefined, TODAY).map((s) => s.store)).toEqual(['P101', 'P150', 'P205', 'P300'])
  })
})

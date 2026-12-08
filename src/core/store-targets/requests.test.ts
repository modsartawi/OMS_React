/**
 * oms 1064 (BackOffice spec 4974 / 4978) — a store target change request's rules: its steps with who and when, the refusal's
 * note as the store reads it, what the page offers a reader (the approve buttons absent outside their reach), and the ask
 * form's block (a reason that needs a file, without one).
 */
import { describe, expect, it } from 'vitest'
import type { StAccess, StReason, StRequest } from '@/core/models/store-targets'
import { askBlock, askBody, closingWords, emptyAsk, monthsOffered, noteBlock, offeredActions, periodOfMonth, reasonBlock, reasonName, stepsOf, whereItStands } from './requests'

const NONE = '0001-01-01T00:00:00'
const request = (over: Partial<StRequest> = {}): StRequest => ({
  requestId: 'Q1',
  store: 'P101',
  month: '2026-12',
  from: '2026-12-05T00:00:00',
  to: '2026-12-09T00:00:00',
  reasonCode: 'CLOSE_ROAD',
  reasonNameEn: 'Close Road',
  reasonNameAr: 'إغلاق طريق',
  reasonNeedsFile: true,
  reasonRetired: false,
  note: '',
  state: 'Waiting',
  stateTime: '2026-12-06T10:00:00',
  stepLevels: ['OPS_SUPERVISOR', 'OPS_SENIOR'],
  stepNo: 2,
  stepLevel: 'OPS_SENIOR',
  waitingFor: [{ employeeNumber: '7001', nameEn: 'Khalid Saad', nameAr: 'خالد سعد' }],
  awaitsMe: false,
  files: 1,
  raisedBy: 'pharm1',
  raisedTime: '2026-12-05T08:00:00',
  submittedTime: '2026-12-05T08:05:00',
  closedTime: NONE,
  answerNote: '',
  answeredBy: '',
  answeredTime: NONE,
  correctionId: '',
  events: [
    { kind: 'Raised', fromState: '', toState: 'Draft', stepNo: 0, stepLevel: '', note: '', by: 'pharm1', time: '2026-12-05T08:00:00' },
    { kind: 'Submitted', fromState: 'Draft', toState: 'Waiting', stepNo: 1, stepLevel: 'OPS_SUPERVISOR', note: '', by: 'pharm1', time: '2026-12-05T08:05:00' },
    { kind: 'Approved', fromState: 'Waiting', toState: 'Waiting', stepNo: 1, stepLevel: 'OPS_SUPERVISOR', note: 'ok', by: '5001', time: '2026-12-06T10:00:00' },
  ],
  ...over,
})
const storeUser: StAccess = { canRaise: true, canApprove: false, canView: false, canViewAll: false, canAnswer: false, stores: ['P101'] }
const supervisor: StAccess = { canRaise: false, canApprove: true, canView: false, canViewAll: false, canAnswer: false, stores: ['P101', 'P102'] }
const owner: StAccess = { canRaise: false, canApprove: false, canView: false, canViewAll: false, canAnswer: true, stores: [] }

describe('a request’s steps, with who and when', () => {
  it('sent, each level in order (approved with its approver and day, the next one waiting with who has it), then the owner', () => {
    const steps = stepsOf(request())
    expect(steps.map((s) => [s.kind, s.level, s.status, s.by, s.time])).toEqual([
      ['sent', '', 'sent', 'pharm1', '2026-12-05T08:05:00'],
      ['level', 'OPS_SUPERVISOR', 'done', '5001', '2026-12-06T10:00:00'],
      ['level', 'OPS_SENIOR', 'waiting', '', ''],
      ['owner', '', 'pending', '', ''],
    ])
    expect(steps[1].note).toBe('ok')
    expect(steps[2].waitingFor.map((p) => p.employeeNumber)).toEqual(['7001'])
  })

  it('a refused step is refused with its note; the later ones are never reached', () => {
    const refused = request({
      state: 'Refused',
      stepNo: 0,
      waitingFor: [],
      events: [
        ...request().events,
        { kind: 'Refused', fromState: 'Waiting', toState: 'Refused', stepNo: 2, stepLevel: 'OPS_SENIOR', note: 'The road reopened on the 6th', by: '7001', time: '2026-12-07T09:00:00' },
      ],
    })
    expect(stepsOf(refused).map((s) => [s.level || s.kind, s.status])).toEqual([
      ['sent', 'sent'],
      ['OPS_SUPERVISOR', 'done'],
      ['OPS_SENIOR', 'refused'],
      ['owner', 'skipped'],
    ])
    expect(stepsOf(refused)[2]).toMatchObject({ by: '7001', time: '2026-12-07T09:00:00', note: 'The road reopened on the 6th' })
  })

  it('a draft is not sent yet; an answered one ends with the owner’s answer', () => {
    const draft = request({ state: 'Draft', stepLevels: [], stepNo: 0, waitingFor: [], submittedTime: NONE, events: [request().events[0]] })
    expect(stepsOf(draft).map((s) => [s.kind, s.status])).toEqual([['sent', 'pending']])
    const answered = request({
      state: 'Answered',
      stepNo: 0,
      waitingFor: [],
      answerNote: 'Target lowered for the closure',
      answeredBy: 'owner1',
      answeredTime: '2026-12-08T11:00:00',
      events: [
        ...request().events,
        { kind: 'Approved', fromState: 'Waiting', toState: 'WithOwner', stepNo: 2, stepLevel: 'OPS_SENIOR', note: '', by: '7001', time: '2026-12-07T09:00:00' },
        { kind: 'Answered', fromState: 'WithOwner', toState: 'Answered', stepNo: 0, stepLevel: '', note: 'Target lowered for the closure', by: 'owner1', time: '2026-12-08T11:00:00' },
      ],
    })
    expect(stepsOf(answered).at(-1)).toMatchObject({ kind: 'owner', status: 'answered', by: 'owner1', time: '2026-12-08T11:00:00', note: 'Target lowered for the closure' })
  })

  it('the list’s rows carry no events: the steps still say where it stands, the decided ones without who', () => {
    const steps = stepsOf(request({ events: [] }))
    expect(steps.map((s) => s.status)).toEqual(['sent', 'done', 'waiting', 'pending'])
    expect(steps[1].by).toBe('')
  })
})

describe('where a request stands, and its end in the store’s words', () => {
  it('waiting at a level with the people who have it; with the owner; closed', () => {
    expect(whereItStands(request())).toEqual({ key: 'waiting', level: 'OPS_SENIOR', people: request().waitingFor })
    expect(whereItStands(request({ state: 'WithOwner', stepNo: 0, waitingFor: [] })).key).toBe('withOwner')
    expect(whereItStands(request({ state: 'Draft' })).key).toBe('draft')
    expect(whereItStands(request({ state: 'Declined' })).key).toBe('declined')
    expect(whereItStands(request({ state: 'Odd' })).key).toBe('unknown')
  })

  it('🚩 a refused request shows the refusal’s note, who and when; a declined one the owner’s reason', () => {
    const refused = request({
      state: 'Refused',
      events: [...request().events, { kind: 'Refused', fromState: 'Waiting', toState: 'Refused', stepNo: 2, stepLevel: 'OPS_SENIOR', note: 'Not a closure', by: '7001', time: '2026-12-07T09:00:00' }],
    })
    expect(closingWords(refused)).toEqual({ kind: 'refused', note: 'Not a closure', by: '7001', time: '2026-12-07T09:00:00', level: 'OPS_SENIOR' })
    const declined = request({ state: 'Declined', answerNote: 'Already in the published target', answeredBy: 'owner1', answeredTime: '2026-12-08T11:00:00', events: [] })
    expect(closingWords(declined)).toEqual({ kind: 'declined', note: 'Already in the published target', by: 'owner1', time: '2026-12-08T11:00:00', level: '' })
    expect(closingWords(request())).toBeNull()
  })
})

describe('what the page offers a reader', () => {
  it('🚩 approve / refuse only for a step owed to the reader, on a store in their reach, with the grant', () => {
    const owed = request({ awaitsMe: true })
    expect(offeredActions(owed, supervisor).decide).toBe(true)
    // Outside the reader's reach: absent, whatever the row says.
    expect(offeredActions(request({ awaitsMe: true, store: 'P999' }), supervisor).decide).toBe(false)
    expect(offeredActions(request({ awaitsMe: false }), supervisor).decide).toBe(false)
    expect(offeredActions(owed, { ...supervisor, canApprove: false }).decide).toBe(false)
    expect(offeredActions(owed, undefined).decide).toBe(false)
    expect(offeredActions(request({ awaitsMe: true, state: 'WithOwner' }), supervisor).decide).toBe(false)
  })

  it('the store sends its own draft; the owner answers a request with the owner', () => {
    expect(offeredActions(request({ state: 'Draft' }), storeUser).submit).toBe(true)
    expect(offeredActions(request({ state: 'Draft', store: 'P102' }), storeUser).submit).toBe(false)
    expect(offeredActions(request(), storeUser).submit).toBe(false)
    expect(offeredActions(request({ state: 'WithOwner' }), owner).answer).toBe(true)
    expect(offeredActions(request({ state: 'WithOwner' }), storeUser).answer).toBe(false)
    expect(offeredActions(request({ state: 'Answered' }), owner).answer).toBe(false)
  })
})

describe('asking for a change', () => {
  const reasons: StReason[] = [
    { code: 'BULK_SALES', nameEn: 'Bulk Sales', nameAr: '', needsFile: false, beforePublish: true, afterPublish: false, active: true, sortOrder: 1 },
    { code: 'CLOSE_ROAD', nameEn: 'Close Road', nameAr: 'إغلاق طريق', needsFile: true, beforePublish: true, afterPublish: true, active: true, sortOrder: 2 },
  ]
  const filled = { ...emptyAsk('P101', '2026-12'), reason: 'BULK_SALES' }

  it('the month’s whole period by default; the months offered are last month to two ahead', () => {
    expect(periodOfMonth('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(emptyAsk('P101', '2026-12')).toMatchObject({ month: '2026-12', from: '2026-12-01', to: '2026-12-31' })
    expect(monthsOffered(new Date(2026, 0, 15))).toEqual(['2025-12', '2026-01', '2026-02', '2026-03'])
  })

  it('🚩 a reason that needs a file blocks the request without one, and lets it go with one', () => {
    const needs = { ...filled, reason: 'CLOSE_ROAD' }
    expect(askBlock(needs, reasons, 0)).toBe('file')
    expect(askBlock(needs, reasons, 1)).toBeNull()
    expect(askBlock(filled, reasons, 0)).toBeNull()
  })

  it('🚩 without the file grant (or a File Server) a reason that needs a file cannot be asked: said before any draft', () => {
    expect(askBlock({ ...filled, reason: 'CLOSE_ROAD' }, reasons, 1, false)).toBe('fileNotPossible')
    expect(askBlock(filled, reasons, 0, false)).toBeNull()
  })

  it('names what is missing: the store, the reason, the period (in order, inside the month), a note too long', () => {
    expect(askBlock({ ...filled, store: '' }, reasons, 0)).toBe('store')
    expect(askBlock({ ...filled, reason: '' }, reasons, 0)).toBe('reason')
    expect(askBlock({ ...filled, reason: 'GONE' }, reasons, 0)).toBe('reason')
    expect(askBlock({ ...filled, from: '' }, reasons, 0)).toBe('period')
    expect(askBlock({ ...filled, from: '2026-12-10', to: '2026-12-09' }, reasons, 0)).toBe('periodOrder')
    expect(askBlock({ ...filled, to: '2027-01-02' }, reasons, 0)).toBe('periodMonth')
    expect(askBlock({ ...filled, note: 'x'.repeat(401) }, reasons, 0)).toBe('noteTooLong')
  })

  it('the body the door takes', () => {
    expect(askBody({ ...filled, note: '  the road  ' })).toEqual({ store: 'P101', month: '2026-12', from: '2026-12-01', to: '2026-12-31', reason: 'BULK_SALES', note: 'the road' })
  })

  it('a reason in the page language: its Arabic when the owner gave one, else its English', () => {
    expect(reasonName({ nameEn: 'Close Road', nameAr: 'إغلاق طريق' }, 'ar')).toBe('إغلاق طريق')
    expect(reasonName({ nameEn: 'Bulk Sales', nameAr: '' }, 'ar')).toBe('Bulk Sales')
    expect(reasonName({ nameEn: 'Close Road', nameAr: 'إغلاق طريق' }, 'en')).toBe('Close Road')
  })
})

describe('the notes and the reasons', () => {
  it('a refusal and a decline need their note; an approval’s is optional; none past 400', () => {
    expect(noteBlock('  ', true)).toBe('note')
    expect(noteBlock('', false)).toBeNull()
    expect(noteBlock('x'.repeat(401), false)).toBe('tooLong')
    expect(noteBlock('Not a closure', true)).toBeNull()
  })

  it('a reason needs its English name; neither name past 100', () => {
    expect(reasonBlock({ nameEn: ' ', nameAr: 'سيول' })).toBe('nameEn')
    expect(reasonBlock({ nameEn: 'Flood', nameAr: 'س'.repeat(101) })).toBe('tooLong')
    expect(reasonBlock({ nameEn: 'Flood', nameAr: '' })).toBeNull()
  })
})

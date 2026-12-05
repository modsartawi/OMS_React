/**
 * oms 1051 (BackOffice spec 4802; the returns 4805, the decision and the send 4806): the returns page's logic. Pure.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { RETURN_STATES, type DeadReturn, type ReturnLine, type ReturnList, type ReturnRefusalReason } from '@/core/models/demand-planning-dead-stock'
import {
  NOTE_MAX,
  RETURN_TABS,
  afterRefusal,
  approveBlock,
  decidedKey,
  decisionFailure,
  keptTotals,
  lineQuantities,
  mayDecide,
  mayRefuse,
  mayResend,
  mayTakeOff,
  pageToShow,
  refusalReasons,
  refuseDialogCloses,
  refuseBlock,
  returnStatus,
  returnsTarget,
  tabOfReturn,
  sendOn,
  withReturn,
} from './returns'

const REASONS: ReturnRefusalReason[] = [
  { code: 'store-will-sell', nameEn: 'The store will sell it', nameAr: 'الفرع سيبيعه', needsNote: false },
  { code: 'other', nameEn: 'Other (say what)', nameAr: 'سبب آخر (اذكره)', needsNote: true },
]

const line = (over: Partial<ReturnLine>): ReturnLine => ({
  lineId: 'L1', item: '100234', itemName: 'Paracetamol', storageLocation: 'A003', qty: 5, unitCost: 100, value: 500, expiry: null, reason: 'chainsells',
  storesSelling30d: 6, daysSinceLastSale: 120, state: 'kept', removed: false, closedAt: null, confirmedQty: 0, issuedQty: 0, receivedQty: 0, ...over,
})
const ret = (over: Partial<DeadReturn>): DeadReturn => ({
  returnId: 'RET1', store: '1204', storeName: 'Riyadh 4', region: 'Center', warehouse: 'C100', day: '2026-12-04T00:00:00', proposedOn: '2026-12-05T03:00:00',
  updatedOn: '2026-12-05T03:00:00', version: 'v1', rows: 2, qty: 7, value: 2600, state: 'proposed', canApprove: true, canResend: false, pollError: '', decidedBy: '', decidedAt: null,
  refusalReasonCode: '', refusalNote: '', removedRows: 0, sentAt: null, drsDraftId: 0, drsState: '', sapDocument: '', issuedAt: null, receivedAt: null, lapsesOn: null,
  lapsedAt: null, closedAt: null, storeRefusalReason: '', sendError: '', lines: [], reasons: null, ...over,
})

describe('a refusal needs a reason', () => {
  it('🚩 cannot be saved without a reason', () => {
    expect(refuseBlock({ reasonCode: '', note: '' }, REASONS)).toBe('reason')
    expect(refuseBlock({ reasonCode: '', note: 'because' }, REASONS)).toBe('reason')
    expect(refuseBlock({ reasonCode: 'store-will-sell', note: '' }, REASONS)).toBeNull()
  })

  it('a reason that is not on the server’s list is no reason', () => {
    expect(refuseBlock({ reasonCode: 'made-up', note: '' }, REASONS)).toBe('reason')
  })

  it('🚩 “other” needs a note; a note is at most 200 characters', () => {
    expect(refuseBlock({ reasonCode: 'other', note: '   ' }, REASONS)).toBe('note')
    expect(refuseBlock({ reasonCode: 'other', note: 'Counted wrong last week' }, REASONS)).toBeNull()
    expect(NOTE_MAX).toBe(200)
    expect(refuseBlock({ reasonCode: 'store-will-sell', note: 'x'.repeat(201) }, REASONS)).toBe('noteTooLong')
    expect(refuseBlock({ reasonCode: 'store-will-sell', note: 'x'.repeat(200) }, REASONS)).toBeNull()
  })
})

describe('the reasons a refusal is chosen from', () => {
  it('🚩 the refuse dialog has its reasons when the list read failed: the opened return carries them too', () => {
    const list = { reasons: REASONS } as ReturnList
    expect(refusalReasons(list, ret({ reasons: null }))).toBe(REASONS)
    // The list could not be read, or answered none: the return opened by a link brings its own.
    expect(refusalReasons(undefined, ret({ reasons: REASONS }))).toBe(REASONS)
    expect(refusalReasons({ reasons: [] } as unknown as ReturnList, ret({ reasons: REASONS }))).toBe(REASONS)
    // Inside a list a return's reasons are null; nothing read yet is no reason at all.
    expect(refusalReasons(undefined, ret({ reasons: null }))).toEqual([])
    expect(refusalReasons(undefined, undefined)).toEqual([])
  })
})

describe('who sees Approve, Refuse and Send again', () => {
  it('🚩 Approve is absent without the grant for that region: the grant AND the server’s word for this return', () => {
    expect(mayDecide(ret({}), true)).toBe(true)
    // The reader holds the approve grant, but this store is outside their region (or is their own): the server says no.
    expect(mayDecide(ret({ canApprove: false }), true)).toBe(false)
    // The server would let them, but the permissions answer holds no approve key.
    expect(mayDecide(ret({}), false)).toBe(false)
  })

  it('only a proposed return is approved', () => {
    for (const state of RETURN_STATES.filter((s) => s !== 'proposed')) expect([state, mayDecide(ret({ state }), true)]).toEqual([state, false])
  })

  it('a return whose send failed is sent again or refused, by the same people', () => {
    const failed = ret({ state: 'sendfailed', canApprove: false, canResend: true })
    expect(mayResend(failed, true)).toBe(true)
    expect(mayResend(failed, false)).toBe(false)
    expect(mayResend(ret({ state: 'sendfailed', canResend: false }), true)).toBe(false)
    expect(mayResend(ret({ canResend: true }), true)).toBe(false)
    expect(mayRefuse(failed, true)).toBe(true)
    expect(mayRefuse(ret({}), true)).toBe(true)
    expect(mayRefuse(ret({ canApprove: false }), true)).toBe(false)
    expect(mayRefuse(ret({ state: 'waiting', canApprove: true }), true)).toBe(false)
  })

  it('the send switch: off is said once, and a server too old to say is taken as on', () => {
    expect(sendOn({ sendOn: false } as ReturnList)).toBe(false)
    expect(sendOn({ sendOn: true } as ReturnList)).toBe(true)
    expect(sendOn(undefined)).toBe(true)
  })
})

describe('a return’s state in words', () => {
  it('🚩 every state has its own words and tone; a lapsed return is named, and is not an unknown state', () => {
    expect(returnStatus(ret({ state: 'lapsed', closedAt: '2026-12-20T08:00:00' }))).toEqual({ state: 'lapsed', tone: 'bad', reason: '' })
    for (const state of RETURN_STATES) expect([state, returnStatus(ret({ state })).state]).toEqual([state, state])
    expect(returnStatus(ret({ state: 'teleported' }))).toEqual({ state: 'unknown', tone: 'off', reason: '' })
  })

  it('reads the words that go with the state: the store’s refusal, why the send failed', () => {
    expect(returnStatus(ret({ state: 'storerefused', storeRefusalReason: ' لا مساحة ' })).reason).toBe('لا مساحة')
    expect(returnStatus(ret({ state: 'sendfailed', sendError: 'PLANT_BLOCKED' })).reason).toBe('PLANT_BLOCKED')
    expect(returnStatus(ret({ state: 'approved', sendError: 'timeout' })).reason).toBe('timeout')
    expect(returnStatus(ret({ state: 'unanswered', pollError: 'no answer' })).reason).toBe('no answer')
    expect(returnStatus(ret({ state: 'refused', refusalNote: 'Counted wrong' })).reason).toBe('')
  })

  it('tones: waiting for a person, under way, done, stopped, set aside', () => {
    const tone = (state: string) => returnStatus(ret({ state })).tone
    expect(tone('proposed')).toBe('info')
    for (const s of ['approved', 'sent', 'waiting', 'confirmed', 'issued']) expect([s, tone(s)]).toEqual([s, 'warn'])
    expect(tone('received')).toBe('ok')
    for (const s of ['sendfailed', 'storerefused', 'lapsed', 'unanswered']) expect([s, tone(s)]).toEqual([s, 'bad'])
    expect(tone('refused')).toBe('off')
  })
})

describe('taking lines off before approving', () => {
  const lines = [line({ lineId: 'L1', qty: 5, value: 500 }), line({ lineId: 'L2', item: '100777', qty: 2, value: 2100.5 }), line({ lineId: 'L3', qty: 1, value: 40, state: 'removed', removed: true })]

  it('the totals of what stays: a worked example', () => {
    expect(keptTotals(lines, new Set())).toEqual({ rows: 2, qty: 7, value: 2600.5 })
    expect(keptTotals(lines, new Set(['L2']))).toEqual({ rows: 1, qty: 5, value: 500 })
    expect(keptTotals(lines, new Set(['L1', 'L2']))).toEqual({ rows: 0, qty: 0, value: 0 })
  })

  it('an approval that takes every line off is a refusal: it is not sent', () => {
    expect(approveBlock(lines, new Set(['L1', 'L2']))).toBe('empty')
    expect(approveBlock(lines, new Set(['L1']))).toBeNull()
    expect(approveBlock(lines, new Set())).toBeNull()
  })

  it('only a kept line of a return the reader may decide can be taken off', () => {
    expect(mayTakeOff(lines[0], true)).toBe(true)
    expect(mayTakeOff(lines[2], true)).toBe(false)
    expect(mayTakeOff(lines[0], false)).toBe(false)
  })
})

describe('a line’s quantities as far as the return has got', () => {
  it('confirmed from confirmed, issued from issued, received at received', () => {
    expect(lineQuantities('waiting', line({ qty: 5 }))).toEqual({ confirmed: null, issued: null, received: null })
    // The store confirmed none of this line: that is a figure, not a blank.
    expect(lineQuantities('confirmed', line({ qty: 5 }))).toEqual({ confirmed: 0, issued: null, received: null })
    expect(lineQuantities('confirmed', line({ qty: 5, confirmedQty: 4 }))).toEqual({ confirmed: 4, issued: null, received: null })
    expect(lineQuantities('issued', line({ qty: 5, confirmedQty: 4, issuedQty: 4 }))).toEqual({ confirmed: 4, issued: 4, received: null })
    expect(lineQuantities('received', line({ qty: 5, confirmedQty: 4, issuedQty: 4, receivedQty: 3 }))).toEqual({ confirmed: 4, issued: 4, received: 3 })
  })

  it('a return closed after the store issued keeps what it issued (lapsed, unanswered)', () => {
    const l = line({ qty: 5, confirmedQty: 5, issuedQty: 5, receivedQty: 0 })
    expect(lineQuantities('unanswered', l)).toEqual({ confirmed: 5, issued: 5, received: null })
    expect(lineQuantities('lapsed', line({ confirmedQty: 5 }))).toEqual({ confirmed: 5, issued: null, received: null })
    expect(lineQuantities('lapsed', line({}))).toEqual({ confirmed: null, issued: null, received: null })
  })
})

describe('a decision the server refused', () => {
  const refused = (code: string) => new ApiError('business', 'Refused', 400, [{ errorCode: code, errorMessage: '', internalErrorCode: '' }])

  it.each([
    ['DP-RETURN-DECIDED', 'decided'],
    ['DP-RETURN-NOT-FOUND', 'notFound'],
    ['DP-RETURN-LINE', 'line'],
    ['DP-RETURN-EMPTY', 'empty'],
    ['DP-RETURN-NOT-APPROVABLE', 'notApprovable'],
    ['DP-RETURN-REGION', 'region'],
    ['DP-RETURN-OWN-STORE', 'ownStore'],
    ['DP-RETURN-REASON', 'reason'],
    ['DP-RETURN-NOTE', 'note'],
    ['DP-RETURN-CHANGED', 'changed'],
  ])('%s reads as %s', (code, kind) => {
    expect(decisionFailure(refused(code))).toBe(kind)
  })

  it('🚩 a return the night rebuilt since it was read is read again, and the lines taken off are forgotten', () => {
    // The approver decides again on what the return holds now: nothing of the old build is kept, nothing is sent again.
    expect(afterRefusal('changed')).toEqual({ say: 'info', forgetLines: true, then: 'read' })
    expect(afterRefusal('line')).toEqual({ say: 'info', forgetLines: true, then: 'read' })
  })

  it('what the page does with every other refusal', () => {
    // Decided first: read again; who decided is said once the return is read.
    expect(afterRefusal('decided')).toEqual({ say: 'none', forgetLines: false, then: 'read' })
    for (const why of ['notApprovable', 'region', 'ownStore'] as const) expect([why, afterRefusal(why)]).toEqual([why, { say: 'info', forgetLines: false, then: 'read' }])
    // Withdrawn by the night: nothing is left to read.
    expect(afterRefusal('notFound')).toEqual({ say: 'info', forgetLines: false, then: 'gone' })
    // The page's own words, and the server's: the return stays as it is.
    for (const why of ['off', 'empty'] as const) expect([why, afterRefusal(why)]).toEqual([why, { say: 'error', forgetLines: false, then: 'stay' }])
    for (const why of ['reason', 'note', 'other'] as const) expect([why, afterRefusal(why)]).toEqual([why, { say: 'server', forgetLines: false, then: 'stay' }])
  })

  it('the code may come in the refusal’s data; a bare 404 is the send switch; anything else is other', () => {
    expect(decisionFailure(new ApiError('business', 'Refused', 400, [], { code: 'DP-RETURN-DECIDED' }))).toBe('decided')
    expect(decisionFailure(new ApiError('business', 'Not found', 404))).toBe('off')
    expect(decisionFailure(new ApiError('server', 'Boom', 500))).toBe('other')
    expect(decisionFailure(new Error('x'))).toBe('other')
  })

  it('🚩 a refusal that could not be sent keeps the dialog and its note', () => {
    // A dropped connection, a 500, or a reason / note the server wants fixed: the dialog stays, with what was typed.
    for (const why of ['other', 'reason', 'note'] as const) expect([why, refuseDialogCloses(why)]).toEqual([why, false])
    // Nothing is left for this reader to refuse: the dialog closes.
    for (const why of ['decided', 'notFound', 'region', 'ownStore', 'off'] as const) expect([why, refuseDialogCloses(why)]).toEqual([why, true])
  })

  it('decided first by the reader themself is not “someone else”', () => {
    expect(decidedKey(ret({ state: 'approved', decidedBy: 'MSartawi' }), 'msartawi')).toBe('approvedByYou')
    expect(decidedKey(ret({ state: 'refused', decidedBy: 'msartawi' }), 'msartawi')).toBe('refusedByYou')
    expect(decidedKey(ret({ state: 'approved', decidedBy: 'other' }), 'msartawi')).toBe('decided')
    expect(decidedKey(ret({ state: 'approved', decidedBy: '' }), '')).toBe('decided')
  })
})

describe('what the page opens on', () => {
  it('the tab, the filters, the page and the return to open', () => {
    expect(RETURN_TABS).toEqual(['proposed', 'open', 'closed'])
    expect(returnsTarget(new URLSearchParams('tab=open&region= Center &store=1204&return=RET1&page=2'))).toEqual({ tab: 'open', region: 'Center', store: '1204', return: 'RET1', page: 2 })
    expect(returnsTarget(new URLSearchParams('tab=teleport&page=x'))).toEqual({ tab: 'proposed', region: '', store: '', return: '', page: 1 })
  })
})

describe('the page of returns that is shown', () => {
  it('🚩 an emptied last page goes back to the last page that has returns', () => {
    // 120 waited on three pages of 50; the approver decided the 20 of page 3: 100 are left, on two pages.
    expect(pageToShow(100, 50, 3)).toBe(2)
    // A bookmarked page far past the end.
    expect(pageToShow(100, 50, 9)).toBe(2)
    expect(pageToShow(101, 50, 9)).toBe(3)
    // A page that exists stays; nothing at all is page 1.
    expect(pageToShow(120, 50, 3)).toBe(3)
    expect(pageToShow(120, 50, 1)).toBe(1)
    expect(pageToShow(0, 50, 4)).toBe(1)
    expect(pageToShow(10, 0, 4)).toBe(1)
  })
})

describe('the tab a return is on', () => {
  it('proposed waits for a person; decided and not final is on its way; final is closed', () => {
    expect(tabOfReturn({ state: 'proposed' })).toBe('proposed')
    for (const state of ['approved', 'sent', 'sendfailed', 'waiting', 'confirmed', 'issued']) expect([state, tabOfReturn({ state })]).toEqual([state, 'open'])
    for (const state of ['received', 'refused', 'storerefused', 'lapsed', 'unanswered']) expect([state, tabOfReturn({ state })]).toEqual([state, 'closed'])
    // Every state the server knows has a tab; an unknown one is looked for among the closed.
    expect(RETURN_STATES.map((state) => tabOfReturn({ state })).filter((t) => !RETURN_TABS.includes(t))).toEqual([])
    expect(tabOfReturn({ state: 'teleported' })).toBe('closed')
  })
})

describe('the list after the server answers one return', () => {
  it('puts it in place, keeping its lines out of the list; unchanged when it is not listed', () => {
    const list = { returns: [ret({ returnId: 'A' }), ret({ returnId: 'B' })] } as ReturnList
    const next = withReturn(list, ret({ returnId: 'B', state: 'approved', lines: [line({})] }))
    expect(next.returns.map((r) => [r.returnId, r.state, r.lines.length])).toEqual([['A', 'proposed', 0], ['B', 'approved', 0]])
    expect(withReturn(list, ret({ returnId: 'Z' }))).toBe(list)
  })
})

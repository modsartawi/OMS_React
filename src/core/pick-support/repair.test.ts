/** The repair menu's pure rules (spec 5019, ADR 0159; oms 1074 over BackOffice 5020, oms 1076 over 5024). */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { PickSupportRepairResult } from '@/core/models/pick-support'
import { PICK_SUPPORT_REPAIRS, moveStoreOptions, repairBody, repairMenu, repairOutcome, repairUnits, type RepairDocument } from './repair'

const doc = (over: Partial<RepairDocument> = {}): RepairDocument => ({
  documentNo: 'PD0009001',
  sourceType: 'WSFT',
  state: 'VOIDED',
  voidReason: 'DELIVERED_UNSOLD',
  units: [{ lineNumber: 1, pickIndex: 1, gtin: '05712249113810', serialNumber: '1751899803373', batchLot: 'VS6RP61', expiryDate: '2027-06-30' }],
  ...over,
})

const entry = (d: RepairDocument, id: string) => repairMenu(d).find((e) => e.id === id)!

const refusal = (code: string, message: string) =>
  new ApiError('business', message, 400, [{ errorCode: code, internalErrorCode: '', errorMessage: message }])

describe('repairMenu', () => {
  it('lists every registered repair, in the registry order, whether or not it applies', () => {
    expect(repairMenu(doc()).map((e) => e.id)).toEqual(PICK_SUPPORT_REPAIRS.map((r) => r.id))
    expect(PICK_SUPPORT_REPAIRS.map((r) => r.id)).toEqual(['unvoid', 'swapSerial', 'waiveSerial', 'reopen', 'removeUnit', 'moveStore'])
  })

  it('offers Unvoid on a VOIDED or PUTBACK document whose end is EXPIRED, DELIVERED_UNSOLD or SUPPORT_RELEASED', () => {
    for (const voidReason of ['EXPIRED', 'DELIVERED_UNSOLD', 'SUPPORT_RELEASED'])
      for (const state of ['VOIDED', 'PUTBACK']) expect(entry(doc({ state, voidReason }), 'unvoid')).toMatchObject({ why: null })
  })

  it('says why Unvoid does not apply: a live document, another end, a source outside the five', () => {
    expect(entry(doc({ state: 'COMPLETE', voidReason: '' }), 'unvoid').why).toBe('notEnded')
    expect(entry(doc({ state: 'CONSUMED', voidReason: '' }), 'unvoid').why).toBe('notEnded')
    expect(entry(doc({ voidReason: 'STORE_CHANGE' }), 'unvoid').why).toBe('otherEnd')
    expect(entry(doc({ sourceType: 'DNR' }), 'unvoid').why).toBe('sourceNotCovered')
    expect(entry(doc({ sourceType: 'POS' }), 'unvoid').why).toBe('sourceNotCovered')
  })

  it('covers OMS, NPHS, WSFT, WP and WASL, read as the server reads them (trimmed, any case)', () => {
    for (const sourceType of ['OMS', 'NPHS', 'WSFT', 'WP', 'WASL', ' wp ']) expect(entry(doc({ sourceType }), 'unvoid').why).toBeNull()
  })

  it('offers Swap serial only on an OPEN or COMPLETE document with a unit', () => {
    expect(entry(doc({ state: 'OPEN', voidReason: '' }), 'swapSerial')).toMatchObject({ why: null, scope: 'unit' })
    expect(entry(doc({ state: 'COMPLETE', voidReason: '' }), 'swapSerial').why).toBeNull()
    expect(entry(doc({ state: 'CONSUMED', voidReason: '' }), 'swapSerial').why).toBe('notLive')
    expect(entry(doc(), 'swapSerial').why).toBe('notLive')
    expect(entry(doc({ state: 'OPEN', voidReason: '', units: [] }), 'swapSerial').why).toBe('noUnits')
    expect(entry(doc({ state: 'OPEN', voidReason: '', sourceType: 'DNR' }), 'swapSerial').why).toBe('sourceNotCovered')
  })
})

describe('repairMenu: the slice-3 repairs (oms 1079, 1081-1083 over BackOffice 5023, 5029-5031)', () => {
  const live = (over: Partial<RepairDocument> = {}) => doc({ state: 'COMPLETE', voidReason: '', ...over })

  it('offers the serial-conflict waiver on any state but CONSUMED, unit-scoped', () => {
    for (const state of ['OPEN', 'COMPLETE', 'VOIDED', 'PUTBACK']) expect(entry(live({ state }), 'waiveSerial')).toMatchObject({ why: null, scope: 'unit' })
    expect(entry(live({ state: 'CONSUMED' }), 'waiveSerial').why).toBe('consumed')
  })

  it('a waiver needs a unit carrying a serial that is not waived yet; a withheld serial still counts as one', () => {
    expect(entry(live({ units: [{ lineNumber: 1, pickIndex: 1, gtin: '05712249113810', serialNumber: '' }] }), 'waiveSerial').why).toBe('noSerial')
    expect(entry(live({ units: [{ lineNumber: 1, pickIndex: 1, gtin: '05712249113810', serialNumber: '', serialWithheld: true }] }), 'waiveSerial').why).toBeNull()
    expect(
      entry(live({ units: [{ lineNumber: 1, pickIndex: 1, gtin: '05712249113810', serialNumber: '1751899803373', serialWaived: true }] }), 'waiveSerial').why,
    ).toBe('allWaived')
  })

  it('offers Reopen on a COMPLETE document only', () => {
    expect(entry(live(), 'reopen')).toMatchObject({ why: null, scope: 'document' })
    for (const state of ['OPEN', 'CONSUMED', 'VOIDED', 'PUTBACK']) expect(entry(live({ state }), 'reopen').why).toBe('notComplete')
  })

  it('offers Remove unit on an OPEN or COMPLETE document with a unit, unit-scoped', () => {
    expect(entry(live({ state: 'OPEN' }), 'removeUnit')).toMatchObject({ why: null, scope: 'unit' })
    expect(entry(live(), 'removeUnit').why).toBeNull()
    for (const state of ['CONSUMED', 'VOIDED', 'PUTBACK']) expect(entry(live({ state }), 'removeUnit').why).toBe('notLive')
    expect(entry(live({ units: [] }), 'removeUnit').why).toBe('noUnits')
  })

  it('offers Move store on a live approval pick only: never an OMS pick, never an ended one', () => {
    for (const sourceType of ['NPHS', 'WSFT', 'WP', 'WASL']) expect(entry(live({ sourceType }), 'moveStore')).toMatchObject({ why: null, scope: 'document' })
    expect(entry(live({ sourceType: 'OMS' }), 'moveStore').why).toBe('notApproval')
    for (const state of ['CONSUMED', 'VOIDED', 'PUTBACK']) expect(entry(live({ state }), 'moveStore').why).toBe('notLive')
  })
})

describe('repairUnits', () => {
  const units = [
    { lineNumber: 1, pickIndex: 1, gtin: '05712249113810', serialNumber: '1751899803373' },
    { lineNumber: 1, pickIndex: 2, gtin: '05712249113810', serialNumber: '1751899803374', serialWaived: true },
    { lineNumber: 2, pickIndex: 1, gtin: '06281100000017', serialNumber: '' },
    { lineNumber: 3, pickIndex: 1, gtin: '05712249113810', serialNumber: '', serialWithheld: true },
  ]
  const d = doc({ state: 'COMPLETE', voidReason: '', units })

  it('the waiver chooses among the units with a serial not yet waived', () => {
    expect(repairUnits('waiveSerial', d).map((u) => `${u.lineNumber}/${u.pickIndex}`)).toEqual(['1/1', '3/1'])
  })

  it('swap and remove choose among every unit', () => {
    expect(repairUnits('swapSerial', d)).toHaveLength(4)
    expect(repairUnits('removeUnit', d)).toHaveLength(4)
  })
})

describe('moveStoreOptions', () => {
  it('lists every store but the pick\'s own, once each, by code', () => {
    const stores = [
      { storeCode: '1201', city: 'Jeddah' },
      { storeCode: ' 1139 ', city: 'Riyadh' },
      { storeCode: '1005', city: 'Dammam' },
      { storeCode: '1201', city: 'Jeddah' },
      { storeCode: '', city: 'x' },
    ]
    expect(moveStoreOptions(stores, '1139')).toEqual([
      { storeCode: '1005', city: 'Dammam' },
      { storeCode: '1201', city: 'Jeddah' },
    ])
    expect(moveStoreOptions(undefined, '1139')).toEqual([])
  })
})

describe('repairBody', () => {
  it('carries the reason and the complaint reference, trimmed, and no actor', () => {
    const body = repairBody(' Delivered on 01-12, never invoiced \n', ' CMP-2026-12-0091 ')
    expect(body).toEqual({ reason: 'Delivered on 01-12, never invoiced', complaintRef: 'CMP-2026-12-0091' })
  })
})

describe('repairOutcome', () => {
  const result: PickSupportRepairResult = {
    repair: 'UNVOID',
    documentNo: 'PD0009001',
    stateBefore: 'VOIDED',
    voidReasonBefore: 'DELIVERED_UNSOLD',
    state: 'COMPLETE',
    revision: 4,
    delivered: true,
    holdsTaken: 0,
    tellTheStoreEn: 'Store 1139: invoice approval APR-77120 at the till.',
    tellTheStoreAr: 'الفرع 1139: أصدر فاتورة الموافقة APR-77120 على نقطة البيع.',
    document: null,
    swap: null,
  }

  it('a 200 is the repair done, whatever its document re-read says', () => {
    expect(repairOutcome('unvoid', { result }, 'x')).toEqual({ kind: 'done', result })
  })

  it('a refusal that says the document moved on offers Refresh and no second press', () => {
    for (const code of ['PICK-00239', 'PICK-00240', 'PICK-00241', 'PICK-00242', 'PICK-00238', 'PICK-00001'])
      expect(repairOutcome('unvoid', { error: refusal(code, 'No - nothing was changed') }, 'x')).toMatchObject({
        kind: 'refused',
        code,
        message: 'No - nothing was changed',
        offerRefresh: true,
        canResend: false,
      })
    expect(repairOutcome('swapSerial', { error: refusal('PICK-00248', 'CONSUMED') }, 'x')).toMatchObject({ offerRefresh: true, canResend: false })
  })

  it('a refusal of the input keeps the dialog sendable: a blank field, another box', () => {
    expect(repairOutcome('unvoid', { error: refusal('PICK-00225', 'A reason and a complaint reference are required') }, 'x')).toMatchObject({
      code: 'PICK-00225',
      offerRefresh: false,
      canResend: true,
    })
    for (const code of ['PICK-00249', 'PICK-00250', 'PICK-00251', 'PICK-00003'])
      expect(repairOutcome('swapSerial', { error: refusal(code, 'm') }, 'x')).toMatchObject({ code, offerRefresh: false, canResend: true })
  })

  it('the slice-3 refusals that say the document moved on offer Refresh; a refusal of the input keeps the dialog sendable', () => {
    const stale: [string, string][] = [
      ['waiveSerial', 'PICK-00244'],
      ['waiveSerial', 'PICK-00245'],
      ['waiveSerial', 'PICK-00247'],
      ['reopen', 'PICK-00253'],
      ['removeUnit', 'PICK-00255'],
      ['removeUnit', 'PICK-00256'],
      ['moveStore', 'PICK-00257'],
      ['moveStore', 'PICK-00258'],
    ]
    for (const [repair, code] of stale)
      expect(repairOutcome(repair as never, { error: refusal(code, 'm') }, 'x')).toMatchObject({ code, offerRefresh: true, canResend: false })
    const input: [string, string][] = [
      ['waiveSerial', 'PICK-00246'],
      ['moveStore', 'PICK-00259'],
      ['moveStore', 'PICK-00260'],
      ['moveStore', 'PICK-00218'],
      ['moveStore', 'PICK-00003'],
    ]
    for (const [repair, code] of input)
      expect(repairOutcome(repair as never, { error: refusal(code, 'm') }, 'x')).toMatchObject({ code, offerRefresh: false, canResend: true })
  })

  it('a bodiless 403 reads denied', () => {
    expect(repairOutcome('unvoid', { error: new ApiError('unknown', 'Unexpected 403', 403) }, 'x')).toEqual({ kind: 'denied' })
  })
})

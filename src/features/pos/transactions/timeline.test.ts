/**
 * Ticket 1014 (BackOffice spec 4695, door 4698) — the till's audit timeline: `audit[]` in `SequenceNumber` order, filtered
 * by kind (lifecycle, lines, pricing, customer, money, receipt, supervisor), with a 24-hour strip of events per hour. The
 * fixture is the voided call-center pickup F: sixteen events, all in the 09:00 hour, two supervisor overrides and three
 * lines voided under the supervisor; and the sale A, reprinted once (`reprints` is rebuilt from the reprint events).
 */
import { describe, expect, it } from 'vitest'
import { consoleAnswer, fixture } from './__fixtures__/door'
import { AUDIT_FILTERS, auditKind, filterEvents, hourStrip } from './timeline'
import { readConsole } from './wire'

const f = readConsole(consoleAnswer(fixture('F')))
const actions = (filter: (typeof AUDIT_FILTERS)[number]) => filterEvents(f.audit, filter).map((e) => e.action)

describe('the timeline filters by kind', () => {
  it('reads the events in sequence, with who, the supervisor, the line, reason, before → after and success', () => {
    expect(f.audit.map((e) => e.sequenceNumber)).toEqual([...Array(16).keys()].map((i) => i + 1))
    const voided = f.audit.find((e) => e.action === 'TRX_VOID')!
    expect(voided).toMatchObject({ supervisorId: 'S-12080', reasonCode: 'WRONG_STRENGTH', beforeValue: 'OPEN', afterValue: 'VOIDED', success: true, lineNumber: null })
    expect(voided.operatorName).not.toBe('')
    expect(f.audit.find((e) => e.reasonCode === 'VOID_AFTER_TENDER')?.otpMobile).toBe('05xxxx0812')
    expect(f.audit.filter((e) => !e.success).map((e) => e.action)).toEqual(['RULES_OFFLINE', 'TENDER_DECLINED'])
  })

  it('offers the ticket’s seven kinds after All', () => {
    expect(AUDIT_FILTERS).toEqual(['all', 'lifecycle', 'lines', 'pricing', 'customer', 'money', 'receipt', 'supervisor'])
  })

  it('each chip keeps only its kind', () => {
    expect(actions('all')).toHaveLength(16)
    expect(actions('lifecycle')).toEqual(['TRX_OPEN', 'SUBMISSION_BIND', 'CUSTOMER_REFUSED', 'VOID_REQUEST', 'TRX_VOID'])
    expect(actions('lines')).toEqual(['LINE_ADD', 'LINE_ADD', 'LINE_VOID', 'LINE_VOID'])
    expect(actions('pricing')).toEqual(['RULES_OFFLINE', 'PROMOTION_APPLIED'])
    expect(actions('money')).toEqual(['TENDER_DECLINED', 'TENDER_ADD', 'TENDER_REVERSE'])
    expect(actions('receipt')).toEqual([])
  })

  it('Supervisor keeps every event a supervisor signed, whatever its kind', () => {
    expect(actions('supervisor')).toEqual(['SUPERVISOR_OVERRIDE', 'SUPERVISOR_OVERRIDE', 'LINE_VOID', 'LINE_VOID', 'TRX_VOID'])
  })

  it('the customer and receipt kinds, and an unknown action only under All', () => {
    expect(['LOYALTY_ATTACH', 'OTP_VERIFIED', 'INSURANCE_APPROVAL'].map(auditKind)).toEqual(['customer', 'customer', 'customer'])
    expect(['RECEIPT_PRINT', 'RECEIPT_REPRINT'].map(auditKind)).toEqual(['receipt', 'receipt'])
    expect(auditKind('SOMETHING_NEW')).toBe('other')
  })
})

describe('the 24-hour strip', () => {
  it('counts the day’s events per hour, marks a failure and a supervisor, and counts later days apart', () => {
    const strip = hourStrip(f.audit, '2026-12-04')
    expect(strip.hours).toHaveLength(24)
    expect(strip.hours[9]).toEqual({ n: 16, failed: true, supervisor: true })
    expect(strip.hours.filter((h) => h.n > 0)).toHaveLength(1)
    expect(strip.later).toBe(0)

    // The delivery sale B was recalled on the two following days.
    const b = readConsole(consoleAnswer(fixture('B')))
    const bStrip = hourStrip(b.audit, '2026-12-02')
    expect(bStrip.hours[18].n).toBe(8)
    expect(bStrip.later).toBe(2)
  })
})

describe('the reprint history', () => {
  it('is rebuilt from the reprint events: when, which event, on which register, who, copy number', () => {
    const a = readConsole(consoleAnswer(fixture('A')))
    expect(a.reprints).toEqual([{ copyNumber: 1, at: '2026-12-04T11:02:14', eventId: expect.stringMatching(/^01M9/), registerId: '0003', operatorId: '12084', operatorName: expect.any(String), reasonCode: 'CUSTOMER_REQUEST', details: expect.stringContaining('employer claim') }])
    expect(readConsole(consoleAnswer(fixture('B'))).reprints).toEqual([])
  })
})

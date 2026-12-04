/**
 * Ticket 1014 (BackOffice spec 4695, door 4698) — the rest of the console answer, read off the wire: a line's picks, rule
 * units and insurance split; the claim, the deductible groups (calculated against applied) and the coupons; the receipt
 * fields; the integrations, each with the rule that matched it; and the Raw door's tables. Expected values come from the
 * fixture's story: the insured sale C (Tawuniya; medicines 20 % capped at 30.00, supplies 10 %, one uncovered lotion), the
 * sale A (two Panadol serials, a BBY trigger and reward, coupon DAWAA15).
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { consoleAnswer, fixture, rawAnswer } from './__fixtures__/door'
import { readConsole, readRaw } from './wire'
import { matchRuleText } from './words'

const t = i18n.getFixedT('en', 'pos-transactions')

describe('a line: its picks, rule units and insurance split', () => {
  const a = readConsole(consoleAnswer(fixture('A')))

  it('the Panadol line carries its two serials and its BBY units', () => {
    const panadol = a.lines[0]
    expect(panadol.picks.map((p) => [p.kind, p.serialNumber, p.batch, p.rsdState])).toEqual([
      ['GS1', 'P7K2Q9X14', 'BN4471', 'DISPENSED'],
      ['GS1', 'P7K2Q9X15', 'BN4471', 'DISPENSED'],
    ])
    expect(panadol.ruleUnits.map((u) => [u.unitIndex, u.ruleId, u.role, u.discount])).toEqual([
      [0, 'BBY 4500123', 'TRIGGER', 0],
      [1, 'BBY 4500123', 'REWARD', 2.7],
    ])
    expect(a.lines[3].picks).toEqual([])
  })

  it('an insured line splits into patient, payer and uncovered', () => {
    const c = readConsole(consoleAnswer(fixture('C')))
    const strips = c.lines[3]
    expect(strips.deductibleGroup).toBe('SUP')
    expect(strips.approvedQuantity).toBe(2)
    // 2 × 95.00 = 190.00 net, 10 % patient share, 15 % VAT on each share.
    expect([strips.deductibleAmount, strips.receivableAmount, strips.uncoveredAmount]).toEqual([19, 171, 0])
    expect(c.lines[4].uncoveredAmount).toBe(24)
  })
})

describe('insurance: the claim, deductible groups and coupons', () => {
  it('the claim and the groups, calculated against applied', () => {
    const c = readConsole(consoleAnswer(fixture('C')))
    expect(c.insurance).toMatchObject({ payerCode: 'TAW', authorizationId: '230045871', referenceNumber: 'PA-7781203', patientName: 'Abdulrahman M. Al-Dossary', insuranceType: 'NPHIES' })
    // Medicines: 20 % of 358.30 = 71.66, capped at 30.00. Supplies: 10 % of 190.00, no cap.
    expect(c.deductibleGroups.map((g) => [g.groupCode, g.rate, g.maxAmount, g.calculated, g.applied])).toEqual([
      ['MED', 20, 30, 71.66, 30],
      ['SUP', 10, 0, 19, 19],
    ])
    expect(c.header.isDeductibleApplicable).toBe(true)
  })

  it('an uninsured sale has no claim, and its coupon is listed', () => {
    const a = readConsole(consoleAnswer(fixture('A')))
    expect(a.insurance).toBeNull()
    expect(a.deductibleGroups).toEqual([])
    expect(a.coupons).toEqual([{ couponNumber: 1, couponCode: 'DAWAA15', campaignId: 'CMP-2026-118 · Winter skin', lineNumber: 3, discount: 15, redeemState: 'REDEEMED' }])
  })
})

describe('the receipt fields', () => {
  it('a printed receipt, and none on a voided basket', () => {
    const a = readConsole(consoleAnswer(fixture('A')))
    expect(a.receipt).toMatchObject({ invoiceNumber: 'INV1208-2026-104417', sequentialNumber: 584231, printedAt: '2026-12-04T10:16:41', operatorName: 'Ahmed Saleh' })
    expect(a.receipt?.zatcaQrBase64).not.toBe('')
    expect(readConsole(consoleAnswer(fixture('F'))).receipt).toBeNull()
  })
})

describe('the integrations, each with the rule that matched it', () => {
  it('attempts matched by the receipt number, the recall registry, and the arrival times', () => {
    const a = readConsole(consoleAnswer(fixture('A')))
    expect(a.integrations.attempts.map((x) => [x.integration, x.operation, x.outcome, x.matchedBy])).toEqual([
      ['GEIDEA', 'PURCHASE', 'SUCCEEDED', 'receipt'],
      ['RSD', 'DISPENSE', 'SUCCEEDED', 'receipt'],
      ['COUPONS', 'REDEEM', 'SUCCEEDED', 'receipt'],
      ['LOYALTY', 'EARN', 'SUCCEEDED', 'receipt'],
      ['SMS', 'E_RECEIPT', 'SUCCEEDED', 'receipt'],
      ['ZATCA', 'REPORT_SIMPLIFIED', 'SUCCEEDED', 'receipt'],
    ])
    expect(a.integrations.recalls).toEqual([expect.objectContaining({ purpose: 'REPRINT', registerId: '0003', matchedBy: 'transactionId' })])
    expect(a.integrations.syncInbox.map((r) => r.entityType)).toEqual(['PosTransactionHeader', 'PosTransactionLine', 'PosTransactionCondition', 'PosTransactionTender', 'PosReceipt', 'PosAuditEvent'])
    expect(a.integrations.syncInbox.every((r) => r.matchedBy === 'entityId' && r.receivedAt !== '')).toBe(true)
  })

  it('the rule reads as words; an unknown rule raw', () => {
    expect(matchRuleText(t, 'transactionId')).toBe('by TransactionId')
    expect(matchRuleText(t, 'receipt')).toBe('by receipt no.')
    expect(matchRuleText(t, 'submissionReference')).toBe('submissionReference')
  })
})

describe('the Raw door', () => {
  it('table by table, as stored; a missing table reads as no row', () => {
    const raw = readRaw(rawAnswer(fixture('A')))
    expect(raw.tables[0]).toMatchObject({ table: 'PosTransactionHeader', rows: [expect.objectContaining({ receiptNumber: '1208-0003-104417' })] })
    expect(raw.tables.find((x) => x.table === 'PosTransactionLine')?.rows).toHaveLength(5)
    expect(raw.tables.find((x) => x.table === 'PosTransactionInsurance')?.rows).toEqual([])
    expect(readRaw({ tables: [{ table: 'X', rows: null }] })).toEqual({ tables: [{ table: 'X', rows: [] }] })
    expect(readRaw(null)).toEqual({ tables: [] })
  })
})

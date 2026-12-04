/**
 * Spec 4695 review — the console reads what the BackOffice doors 4698 / 4699 actually send (their answer classes,
 * `Sartawi.Retail.Data/Modules/Pos/TransactionConsole/PosTransactionConsoleAnswer.Mirror.cs` and
 * `PosTransactionConsoleConnected.cs`), not the shapes the prototype guessed: the open refund reservations with their money
 * and who holds them, an exchange tied by its pair alone, the integration attempts and recalls under the mirror's columns,
 * and the connected documents' state words. Each answer below is written as the door serialises it.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { readConsole } from './wire'
import { connectedStateSev, connectedStateText, matchRuleText } from './words'

const t = i18n.getFixedT('en', 'pos-transactions')
const tAr = i18n.getFixedT('ar', 'pos-transactions')

describe('returns (door 4698)', () => {
  it('a reservation is an open one: its money, who reserved it, when, HELD', () => {
    const c = readConsole({
      returns: {
        saleTransactionId: 'S1',
        reservations: [{ reservationId: 'R1', originalTransactionId: 'S1', amount: 14.79, reservedBy: '12084', reservedAt: '2026-12-04T10:01:02', state: 'HELD' }],
      },
    })
    expect(c.returns.reservations).toEqual([
      { reservationId: 'R1', originalTransactionId: 'S1', amount: 14.79, reservedBy: '12084', reservedAt: '2026-12-04T10:01:02', state: 'HELD' },
    ])
  })

  it('a return against the sale says whether it counts, and carries the conditions it refunded; a line carries the money left', () => {
    const c = readConsole({
      returns: {
        returns: [
          { transactionId: 'R1', counts: true, conditions: [{ originalLineNumber: 1, stepNumber: 20, conditionCounter: 1, conditionKey: 'BBY1', returnTransactionId: 'R1', returnLineNumber: 1, refundedAt: '2026-12-04T10:00:00' }] },
          { transactionId: 'R2', counts: false, state: 'Voided' },
        ],
        leftToRefund: [{ lineNumber: 1, description: 'PANADOL', sold: 3, returned: 2, left: 1, amountReturned: 20, amountLeft: 10 }],
      },
    })
    expect(c.returns.returns.map((r) => [r.transactionId, r.counts, r.conditions.map((k) => k.conditionKey)])).toEqual([
      ['R1', true, ['BBY1']],
      ['R2', false, []],
    ])
    expect(c.returns.leftToRefund[0].amountLeft).toBe(10)
  })
})

describe('exchange (door 4698)', () => {
  it('a leg tied only by its pair is still an exchange, even with a blank group', () => {
    const c = readConsole({ exchange: { groupId: '', pair: { transactionId: 'P1', receiptNumber: 'R-1', kind: 'ExchangeSale' }, matchedBy: 'pair' } })
    expect(c.exchange).toMatchObject({ groupId: '', matchedBy: 'pair', pair: { transactionId: 'P1', receiptNumber: 'R-1' } })
  })

  it('a group with its other leg missing is an exchange; no group and no pair is none', () => {
    expect(readConsole({ exchange: { groupId: 'G1', pair: null, matchedBy: null } }).exchange).toEqual({ groupId: 'G1', pair: null, matchedBy: '' })
    expect(readConsole({ exchange: { groupId: '', pair: null } }).exchange).toBeNull()
    expect(readConsole({ exchange: null }).exchange).toBeNull()
  })
})

describe('integrations (door 4698)', () => {
  it('an attempt under the mirror columns: IntegrationType, Status, FailureReason, the store and the operator', () => {
    const c = readConsole({
      integrations: {
        attempts: [
          {
            attemptId: 'A1', transactionReference: 'CCS-1', integration: 'CALL_CENTER_ORDER', storeCode: '1208', operatorId: '12084', startedAt: '2026-12-04T09:48:38',
            finishedAt: '2026-12-04T09:48:39', outcome: 'FAILED', message: 'OMS-DLV-0412', shippedAt: '2026-12-04T09:49:00', matchedBy: 'submissionReference',
          },
        ],
      },
    })
    expect(c.integrations.attempts).toEqual([
      {
        attemptId: 'A1', transactionReference: 'CCS-1', integration: 'CALL_CENTER_ORDER', storeCode: '1208', operatorId: '12084', startedAt: '2026-12-04T09:48:38',
        finishedAt: '2026-12-04T09:48:39', outcome: 'FAILED', message: 'OMS-DLV-0412', shippedAt: '2026-12-04T09:49:00', matchedBy: 'submissionReference',
      },
    ])
  })

  it('a recall: when, the requesting store, the channel, who asked (by name, else the user)', () => {
    const c = readConsole({
      integrations: {
        recalls: [{ recallId: 'RC1', recalledAt: '2026-12-04T11:02:10', requestingStore: '1208', channel: 'POS', requestingUser: '12084', operatorId: '12084', operatorName: 'Ahmed Saleh', matchedBy: 'transactionId' }],
      },
    })
    expect(c.integrations.recalls).toEqual([
      { recallId: 'RC1', recalledAt: '2026-12-04T11:02:10', requestingStore: '1208', channel: 'POS', requestingUser: '12084', operatorId: '12084', operatorName: 'Ahmed Saleh', matchedBy: 'transactionId' },
    ])
  })

  it('a sync arrival carries its entity, action, attempts and error; no version', () => {
    const c = readConsole({
      integrations: {
        syncInbox: [{ inboxId: 'I1', entityType: 'TRANSACTION', entityId: 'T1:1-8', action: 'EVENTS', stampedAt: 'a', receivedAt: 'b', appliedAt: null, status: 'ERROR', attemptsCount: 3, errorMessage: 'boom', matchedBy: 'entityEvents', version: 9 }],
      },
    })
    expect(c.integrations.syncInbox[0]).toEqual({
      inboxId: 'I1', entityType: 'TRANSACTION', entityId: 'T1:1-8', action: 'EVENTS', stampedAt: 'a', receivedAt: 'b', appliedAt: null, status: 'ERROR', attemptsCount: 3, errorMessage: 'boom', matchedBy: 'entityEvents',
    })
  })

  it('every rule the door uses reads as words, in both languages', () => {
    for (const rule of ['transactionId', 'receipt', 'submissionReference', 'entityId', 'entityEvents']) {
      expect(matchRuleText(t, rule)).not.toBe(rule)
      expect(matchRuleText(tAr, rule)).not.toBe(rule)
    }
    expect(matchRuleText(t, 'submissionReference')).toBe('by call-center submission')
    expect(matchRuleText(t, 'somethingNew')).toBe('somethingNew')
  })
})

describe('reprints (door 4698)', () => {
  it('a reprint carries its event id and the register it was printed on', () => {
    const c = readConsole({ reprints: [{ copyNumber: 2, at: '2026-12-04T11:00:00', eventId: 'E9', operatorId: '12084', operatorName: 'Ahmed', registerId: '0003', reasonCode: null, details: 'ReprintCount=2' }] })
    expect(c.reprints[0]).toMatchObject({ copyNumber: 2, eventId: 'E9', registerId: '0003' })
    expect(readConsole({ reprints: [{ copyNumber: 1 }] }).reprints[0]).toMatchObject({ eventId: '', registerId: '' })
  })
})

describe('a line (door 4698): picks, rule units', () => {
  it('a pick carries the GS1 lot apart from the SAP batch; a rule unit its net, discount and paid', () => {
    const c = readConsole({
      lines: [{ lineNumber: 1, picks: [{ pickIndex: 0, kind: 'GS1', lot: 'L1', batch: 'B1', rsdState: 'CHECKED' }], ruleUnits: [{ unitIndex: 0, net: 10, discount: 2.5, paid: 7.5, ruleId: 'x' }] }],
    })
    expect(c.lines[0].picks[0]).toMatchObject({ lot: 'L1', batch: 'B1', rsdState: 'CHECKED' })
    expect(c.lines[0].ruleUnits).toEqual([{ unitIndex: 0, net: 10, discount: 2.5, paid: 7.5 }])
  })
})

describe('connected document states (door 4699)', () => {
  it('the door’s own words, the shift, the undispense and a transaction’s state each read as a word with a tone', () => {
    const cases: [string, string, string][] = [
      ['found', 'Found', 'ok'],
      ['notFound', 'Not found', 'mute'],
      ['deleted', 'Deleted', 'bad'],
      ['pending', 'Pending', 'warn'],
      ['failed', 'Failed', 'bad'],
      ['processed', 'Processed', 'ok'],
      ['OPEN', 'Open', 'go'],
      ['CLOSED', 'Closed', 'ok'],
      ['Ready', 'Ready to undispense', 'warn'],
      ['Done', 'Undispensed', 'ok'],
      ['Invoiced', 'Invoiced', 'ok'],
      ['Voided', 'Voided', 'bad'],
    ]
    expect(cases.map(([s]) => [s, connectedStateText(t, s), connectedStateSev(s)])).toEqual(cases)
    for (const [s] of cases) expect(connectedStateText(tAr, s)).not.toBe(s)
  })

  it('an unknown state is shown raw, neutral', () => {
    expect([connectedStateText(t, '53'), connectedStateSev('53')]).toEqual(['53', 'mute'])
  })
})

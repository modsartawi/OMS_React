/**
 * Ticket 1013 (BackOffice spec 4695) — the POS transaction console's grants, read off the ONE permissions answer.
 * BackOffice 4696's seed: the CONTROLLER `PosTransactionConsole`, COMMAND 03 (view) and 06 (raw). Both fail closed.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { canSeeRaw, canViewPosTransactions } from './access'

const holding = (...screens: string[]) => permissionsOf({ screens })

describe('the predicates read their own keys', () => {
  it('the search, the console and the menu leaf: PosTransactionConsole:03', () => {
    expect(canViewPosTransactions(holding('PosTransactionConsole:03'))).toBe(true)
    expect(canViewPosTransactions(holding('PosTransactionConsole:06', 'InsuranceInvoiceLookup:03', 'ActionSyncConsole:03', 'RetailInvoice:03'))).toBe(false)
  })

  it('the raw rows: PosTransactionConsole:06, and only beside the view key', () => {
    expect(canSeeRaw(holding('PosTransactionConsole:03', 'PosTransactionConsole:06'))).toBe(true)
    expect(canSeeRaw(holding('PosTransactionConsole:03'))).toBe(false)
    expect(canSeeRaw(holding('PosTransactionConsole:06'))).toBe(false)
  })
})

describe('fails closed', () => {
  it('no answer, a pending answer or a failed one grants nothing', () => {
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    const failed = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    for (const p of [permissionsOf(null), pending, failed]) {
      expect(canViewPosTransactions(p)).toBe(false)
      expect(canSeeRaw(p)).toBe(false)
    }
  })
})

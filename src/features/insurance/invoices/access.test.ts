/**
 * Ticket 1012 (BackOffice spec 4649) — the insurance invoices screen's grant, read off the ONE permissions answer.
 * BackOffice 4650's seed: the CONTROLLER `InsuranceInvoiceLookup`, COMMAND 03 only. It reads its own key and fails closed.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { canOpenReferralCase, canViewInsuranceInvoices } from './access'

const holding = (...screens: string[]) => permissionsOf({ screens })

describe('the predicates read their own keys', () => {
  it('the screen and the menu leaf: InsuranceInvoiceLookup:03', () => {
    expect(canViewInsuranceInvoices(holding('InsuranceInvoiceLookup:03'))).toBe(true)
    expect(canViewInsuranceInvoices(holding('InsuranceInvoiceLookup:01', 'Nphies:03', 'InsuranceReferralSupport:03', 'OmsInsuranceView:03'))).toBe(false)
  })

  it('a referral case link: InsuranceReferralSupport:03, never its Act key', () => {
    expect(canOpenReferralCase(holding('InsuranceReferralSupport:03'))).toBe(true)
    expect(canOpenReferralCase(holding('InsuranceReferralSupport:06', 'InsuranceInvoiceLookup:03'))).toBe(false)
  })
})

describe('fails closed', () => {
  it('no answer, a pending answer or a failed one grants nothing', () => {
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    const failed = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    for (const p of [permissionsOf(null), pending, failed]) {
      expect(canViewInsuranceInvoices(p)).toBe(false)
      expect(canOpenReferralCase(p)).toBe(false)
    }
  })
})

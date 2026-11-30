/**
 * Ticket 4567 (BackOffice spec 4563) — the Tawuniya console's grants, read off the ONE permissions answer. BackOffice
 * 4564's seed: the CONTROLLER `InsuranceReferralSupport` — 03 view (the list and a case, the menu leaf), 06 act (give
 * back, settle, re-send). Each predicate reads its own key and nothing else, and every one fails closed.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { canActOnReferrals, canViewReferrals } from './access'

const holding = (...screens: string[]) => permissionsOf({ screens })
const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
const failed = permissionsFromQuery({ isPending: false, isError: true, data: undefined })

describe('each predicate reads its own key', () => {
  it('View opens the list, a case and the menu leaf: InsuranceReferralSupport:03', () => {
    expect(canViewReferrals(holding('InsuranceReferralSupport:03'))).toBe(true)
    expect(canViewReferrals(holding('InsuranceReferralSupport:06'))).toBe(false)
  })

  it('Act gives back, settles and re-sends: InsuranceReferralSupport:06, never View', () => {
    expect(canActOnReferrals(holding('InsuranceReferralSupport:06'))).toBe(true)
    expect(canActOnReferrals(holding('InsuranceReferralSupport:03'))).toBe(false)
  })
})

describe('neighbouring grants open neither', () => {
  it('the Care Connect console, the pattern cases, the Bupa report and the insurance view', () => {
    const p = holding('CareConnectSupport:03', 'CareConnectSupport:01', 'InsurancePattern:03', 'InsurancePattern:06', 'BupaLineOutcomes:03', 'OmsInsuranceView:03')
    expect(canViewReferrals(p)).toBe(false)
    expect(canActOnReferrals(p)).toBe(false)
  })
})

describe('fails closed', () => {
  it('no answer, a pending answer or a failed one grants nothing', () => {
    for (const p of [permissionsOf(null), pending, failed]) {
      expect(canViewReferrals(p)).toBe(false)
      expect(canActOnReferrals(p)).toBe(false)
    }
  })
})

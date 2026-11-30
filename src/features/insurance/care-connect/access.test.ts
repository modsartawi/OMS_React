/**
 * Ticket 4569 (BackOffice spec 4563) — the Care Connect console's grants, read off the ONE permissions answer. BackOffice
 * 4568's seed: the CONTROLLER `CareConnectSupport` — 03 view (the list and a case, the menu leaf), 01 manage (the aging
 * setting). Each predicate reads its own key and nothing else, and every one fails closed.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { canManageCareConnect, canViewCareConnect } from './access'

const holding = (...screens: string[]) => permissionsOf({ screens })
const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
const failed = permissionsFromQuery({ isPending: false, isError: true, data: undefined })

describe('each predicate reads its own key', () => {
  it('View opens the list, a case and the menu leaf: CareConnectSupport:03', () => {
    expect(canViewCareConnect(holding('CareConnectSupport:03'))).toBe(true)
    expect(canViewCareConnect(holding('CareConnectSupport:01'))).toBe(false)
  })

  it('Manage changes the aging days: CareConnectSupport:01, never View', () => {
    expect(canManageCareConnect(holding('CareConnectSupport:01'))).toBe(true)
    expect(canManageCareConnect(holding('CareConnectSupport:03'))).toBe(false)
  })
})

describe('neighbouring grants open neither', () => {
  it('the Bupa line outcomes report, the pattern cases and the Tawuniya console', () => {
    const p = holding('BupaLineOutcomes:03', 'InsurancePattern:03', 'InsurancePattern:01', 'OmsInsuranceView:03')
    expect(canViewCareConnect(p)).toBe(false)
    expect(canManageCareConnect(p)).toBe(false)
  })
})

describe('fails closed', () => {
  it('no answer, a pending answer or a failed one grants nothing', () => {
    for (const p of [permissionsOf(null), pending, failed]) {
      expect(canViewCareConnect(p)).toBe(false)
      expect(canManageCareConnect(p)).toBe(false)
    }
  })
})

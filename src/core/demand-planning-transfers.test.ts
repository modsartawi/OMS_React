// oms 1040 (BackOffice 4747 D10, 4754): who sees the transfer additions, and when the server draws none of them.
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { permissionsOf } from '@/core/permissions'
import { canViewTransfers, pairedByKey, transfersAbsent } from './demand-planning-transfers'

describe('the transfers view grant', () => {
  it('is DemandPlanningTransfers 01, not demand planning’s own view', () => {
    expect(canViewTransfers(permissionsOf({ screens: ['DemandPlanningTransfers:01'] }))).toBe(true)
    expect(canViewTransfers(permissionsOf({ screens: ['DemandPlanning:03'] }))).toBe(false)
    expect(canViewTransfers(permissionsOf(null))).toBe(false)
  })
})

describe('a transfers route that is absent', () => {
  it('is a 404: the switch is off, so nothing is drawn', () => {
    expect(transfersAbsent(new ApiError('unknown', 'Not Found', 404))).toBe(true)
  })

  it('is not any other failure, nor no failure', () => {
    expect(transfersAbsent(new ApiError('server', 'boom', 500))).toBe(false)
    expect(transfersAbsent(new ApiError('auth', 'no', 403))).toBe(false)
    expect(transfersAbsent(null)).toBe(false)
    expect(transfersAbsent(new Error('x'))).toBe(false)
  })
})

describe('how a trip was paired (finding 12)', () => {
  it('reads the same on every screen', () => {
    expect(pairedByKey('city')).toBe('sameCity')
    expect(pairedByKey('region')).toBe('sameRegion')
  })

  it('draws nothing for a value it does not know', () => {
    expect(pairedByKey('')).toBeNull()
    expect(pairedByKey('country')).toBeNull()
    expect(pairedByKey(undefined)).toBeNull()
  })
})

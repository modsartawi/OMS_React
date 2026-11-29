/**
 * BackOffice ticket 4541 (spec 4536 D9) — the return-pincode grants, as BackOffice 4540 seeds them on the CONTROLLER
 * `ReturnPincode`: 03 view (the page, Load, Check, Send within time) and AFTERTIME (the after-time choice).
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { canIssueAfterTime, canViewReturnPincode } from './access'

const holding = (...screens: string[]) => permissionsOf({ screens })

describe('each predicate reads its own key', () => {
  it('view: ReturnPincode:03', () => {
    expect(canViewReturnPincode(holding('ReturnPincode:03'))).toBe(true)
    expect(canViewReturnPincode(holding('ReturnPincode:AFTERTIME'))).toBe(false)
    expect(canViewReturnPincode(holding('ParkedReturns:03'))).toBe(false)
  })

  it('after time: ReturnPincode:AFTERTIME', () => {
    expect(canIssueAfterTime(holding('ReturnPincode:AFTERTIME'))).toBe(true)
    expect(canIssueAfterTime(holding('ReturnPincode:03'))).toBe(false)
  })
})

describe('fails closed', () => {
  it('no answer, a pending answer or a failed one grants nothing', () => {
    for (const p of [
      permissionsOf(null),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
    ])
      for (const can of [canViewReturnPincode, canIssueAfterTime]) expect(can(p)).toBe(false)
  })
})

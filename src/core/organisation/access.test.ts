/**
 * The Organisation and Store duty grants (BackOffice spec 4456, `OrganisationGrants.cs`), read off the one permissions
 * answer. Each predicate is exactly one key; a neighbouring key opens nothing, and no answer opens nothing.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf, type ScreenKey } from '@/core/permissions'
import { canEditOrganisation, canViewOrganisation, canViewStoreDuty, isDutyAdministrator } from './access'

const holding = (...screens: ScreenKey[]) => permissionsOf({ screens })

describe('the organisation predicates', () => {
  it('view the board = Organisation:03; the editor key alone does not open it', () => {
    expect(canViewOrganisation(holding('Organisation:03'))).toBe(true)
    expect(canViewOrganisation(holding('Organisation:02', 'StoreDuty:03'))).toBe(false)
  })

  it('edit the organisation = Organisation:02', () => {
    expect(canEditOrganisation(holding('Organisation:03', 'Organisation:02'))).toBe(true)
    expect(canEditOrganisation(holding('Organisation:03', 'StoreDuty:02'))).toBe(false)
  })

  it('view store duty = StoreDuty:03; the board key does not open it', () => {
    expect(canViewStoreDuty(holding('StoreDuty:03'))).toBe(true)
    expect(canViewStoreDuty(holding('Organisation:03', 'StoreDuty:02'))).toBe(false)
  })

  it('duty administrator = StoreDuty:02; the organisation editor is no duty administrator', () => {
    expect(isDutyAdministrator(holding('StoreDuty:03', 'StoreDuty:02'))).toBe(true)
    expect(isDutyAdministrator(holding('StoreDuty:03', 'Organisation:02'))).toBe(false)
  })

  it('fails closed on no answer, an error and pending', () => {
    const errored = permissionsFromQuery({ isPending: false, isError: true, data: undefined })
    const pending = permissionsFromQuery({ isPending: true, isError: false, data: undefined })
    for (const p of [permissionsOf(null), errored, pending])
      for (const can of [canViewOrganisation, canEditOrganisation, canViewStoreDuty, isDutyAdministrator])
        expect(can(p)).toBe(false)
  })
})

/**
 * oms 1061 (BackOffice spec 4966) — the Field visits nav group: the phone's 'Visit a store', shown only for the visit grant
 * AND while `FieldVisits/Access` answers that the reader may visit. A switched-off server (Access 404), a reader with no
 * seat at a visiting level, an errored or pending answer: no leaf, no group.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf } from '@/core/permissions'
import { markedLeaf, MENU } from './menu-model'
import { FIELD_VISITS_MENU } from './menu-field-visits'
import { isGated, resolveMenu } from './useVisibleMenu'

const shown = (screens: string[], offered: boolean) =>
  resolveMenu([FIELD_VISITS_MENU], permissionsOf({ screens }), () => offered).items.flatMap((g) => g.items ?? []).map((i) => i.routerLink)

describe('the Field visits group (oms 1061)', () => {
  it('is placed once in the menu; the visit leaf is gated, offered by Access, and lit on a visit’s page', () => {
    expect(MENU.filter((g) => g === FIELD_VISITS_MENU)).toHaveLength(1)
    const visit = (FIELD_VISITS_MENU.items ?? [])[0]
    expect(visit.routerLink).toBe('/field-visits/visit')
    expect(isGated(visit)).toBe(true)
    expect(visit.offered).toBeDefined()
    expect(markedLeaf(MENU, '/field-visits/visit/01JV')?.labelKey).toBe('field-visits:menu.visit')
  })

  it('🚩 shown with the visit grant while Access says yes', () => {
    // oms 1062: the visitor's plan beside it.
    expect(shown(['FieldVisits:01'], true)).toEqual(['/field-visits/visit', '/field-visits/plan'])
  })

  it('🚩 absent while the switch is off (Access 404 = not offered), without the grant, or with no answer', () => {
    expect(shown(['FieldVisits:01'], false)).toEqual([])
    expect(shown(['SpecialRequests:01'], true)).toEqual([])
    for (const p of [
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
    ])
      expect(resolveMenu([FIELD_VISITS_MENU], p, () => true).items).toEqual([])
  })
})

describe('the desktop leaves (oms 1062)', () => {
  const leaves = (screens: string[]) => shown(screens, true)

  it('🚩 each behind its grant: the plan for a visitor or a reader, an area and a store for a reader, the checklist for its maintainer', () => {
    expect(leaves(['FieldVisits:01'])).toEqual(['/field-visits/visit', '/field-visits/plan'])
    expect(leaves(['FieldVisits:03'])).toEqual(['/field-visits/plan', '/field-visits/area', '/field-visits/store'])
    expect(leaves(['FieldVisitsChecklist:02'])).toEqual(['/field-visits/checklist'])
    for (const leaf of (FIELD_VISITS_MENU.items ?? []).slice(1)) {
      expect(isGated(leaf)).toBe(true)
      expect(leaf.offered).toBeDefined()
    }
  })

  it('🚩 none while the switch is off (Access 404 = not offered)', () => {
    expect(shown(['FieldVisits:01', 'FieldVisits:03', 'FieldVisitsChecklist:02'], false)).toEqual([])
  })

  it('each page lights its own leaf; a visit read lights none of the phone’s', () => {
    expect(markedLeaf(MENU, '/field-visits/plan')?.labelKey).toBe('field-visits:menu.plan')
    expect(markedLeaf(MENU, '/field-visits/store/P101')?.labelKey).toBe('field-visits:menu.store')
    expect(markedLeaf(MENU, '/field-visits/checklist')?.labelKey).toBe('field-visits:menu.checklist')
    expect(markedLeaf(MENU, '/field-visits/visits/V1')?.labelKey).not.toBe('field-visits:menu.visit')
  })
})

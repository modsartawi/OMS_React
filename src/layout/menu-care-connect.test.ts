/**
 * Ticket 4569 (BackOffice spec 4563) — the Insurance group's Bupa Care Connect leaf reads the View key
 * (`CareConnectSupport:03`) and its settings leaf the Manage key (`CareConnectSupport:01`), off the ONE permissions answer,
 * failing closed. Read out of the REAL `MENU` through the real `resolveMenu`.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf, type Permissions } from '@/core/permissions'
import { MENU, markedLeaf } from './menu-model'
import { resolveMenu } from './useVisibleMenu'

type Item = (typeof MENU)[number]

const leaves = (items: Item[]): Item[] => items.flatMap((i) => (i.items ? leaves(i.items) : [i]))
const visible = (p: Permissions) => leaves(resolveMenu(MENU, p).items).map((l) => l.labelKey)
const holding = (...screens: string[]) => permissionsOf({ screens })

const GROUP = 'insurance-patterns:menu.group'
const LEAF = 'care-connect:menu.careConnect'
const SETTINGS = 'care-connect:menu.settings'

describe('4569 — the Care Connect leaves', () => {
  it('sit in the Insurance group at /insurance/care-connect and /insurance/care-connect/settings', () => {
    const group = MENU.find((g) => g.labelKey === GROUP)
    expect(leaves([group!]).filter((l) => l.labelKey.startsWith('care-connect:')).map((l) => [l.labelKey, l.routerLink])).toEqual([
      [LEAF, '/insurance/care-connect'],
      [SETTINGS, '/insurance/care-connect/settings'],
    ])
  })

  it('a case lights the console leaf; the settings light their own', () => {
    expect(markedLeaf(MENU, '/insurance/care-connect')?.labelKey).toBe(LEAF)
    expect(markedLeaf(MENU, '/insurance/care-connect/1006358459')?.labelKey).toBe(LEAF)
    expect(markedLeaf(MENU, '/insurance/care-connect/settings')?.labelKey).toBe(SETTINGS)
  })

  it('View shows the console leaf alone; Manage the settings leaf alone', () => {
    expect(visible(holding('CareConnectSupport:03'))).toEqual([LEAF])
    expect(visible(holding('CareConnectSupport:01'))).toEqual([SETTINGS])
  })

  it('the neighbouring insurance grants open neither', () => {
    const shown = visible(holding('BupaLineOutcomes:03', 'InsurancePattern:03', 'InsurancePattern:01', 'OmsInsuranceView:03'))
    expect(shown).not.toContain(LEAF)
    expect(shown).not.toContain(SETTINGS)
  })

  it('fail closed: hidden without the key, while pending or on an error', () => {
    for (const p of [
      holding(),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
    ])
      expect(visible(p)).toEqual([])
  })
})

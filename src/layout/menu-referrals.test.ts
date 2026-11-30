/**
 * Ticket 4567 (BackOffice spec 4563) — the Insurance group's Tawuniya referrals leaf reads the View key
 * (`InsuranceReferralSupport:03`) off the ONE permissions answer, failing closed; Act alone does not open it. Read out of
 * the REAL `MENU` through the real `resolveMenu`.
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
const LEAF = 'insurance-referrals:menu.referrals'

describe('4567 — the Tawuniya referrals leaf', () => {
  it('sits in the Insurance group at /insurance/referrals', () => {
    const group = MENU.find((g) => g.labelKey === GROUP)
    expect(leaves([group!]).filter((l) => l.labelKey.startsWith('insurance-referrals:')).map((l) => [l.labelKey, l.routerLink])).toEqual([[LEAF, '/insurance/referrals']])
  })

  it('a case lights the console leaf', () => {
    expect(markedLeaf(MENU, '/insurance/referrals')?.labelKey).toBe(LEAF)
    expect(markedLeaf(MENU, '/insurance/referrals/REF-292')?.labelKey).toBe(LEAF)
  })

  it('View shows the leaf alone; Act alone does not', () => {
    expect(visible(holding('InsuranceReferralSupport:03'))).toEqual([LEAF])
    expect(visible(holding('InsuranceReferralSupport:06'))).not.toContain(LEAF)
  })

  it('the neighbouring insurance grants do not open it', () => {
    expect(visible(holding('CareConnectSupport:03', 'InsurancePattern:03', 'BupaLineOutcomes:03', 'OmsInsuranceView:03'))).not.toContain(LEAF)
  })

  it('fails closed: hidden without the key, while pending or on an error', () => {
    for (const p of [
      holding(),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
    ])
      expect(visible(p)).toEqual([])
  })
})

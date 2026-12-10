/**
 * Oms 1066 (BackOffice spec 5005) — the Wasfaty nav group: `/wasfaty/*`, one leaf per screen grant, placed once and LAST.
 * Read out of the REAL `MENU`. A user with none of the Wasfaty grants sees no group at all.
 */
import { describe, expect, it } from 'vitest'
import { permissionsFromQuery, permissionsOf, type Permissions } from '@/core/permissions'
import { markedLeaf, MENU, type ShellMenuItem } from './menu-model'
import { WASFATY_MENU, wasfatyHome } from './menu-wasfaty'
import { isGated, resolveMenu } from './useVisibleMenu'

const leavesOf = (items: ShellMenuItem[]): ShellMenuItem[] => items.flatMap((i) => (i.items ? leavesOf(i.items) : [i]))
const shown = (p: Permissions) => resolveMenu([WASFATY_MENU], p).items.flatMap((g) => leavesOf(g.items ?? [])).map((l) => l.routerLink)
const holding = (...screens: string[]) => permissionsOf({ screens })

describe('the Wasfaty nav group (oms 1066)', () => {
  it('is ONE group of its own, placed last, after Insurance', () => {
    expect(MENU.filter((g) => g === WASFATY_MENU)).toHaveLength(1)
    expect(MENU.at(-1)).toBe(WASFATY_MENU)
    expect(MENU.at(-2)?.labelKey).toBe('insurance-patterns:menu.group')
    expect(WASFATY_MENU.labelKey).toBe('wasfaty-erxs:menu.group')
  })

  it('every leaf is gated and lives under /wasfaty', () => {
    const leaves = leavesOf([WASFATY_MENU])
    expect(leaves.map((l) => l.routerLink)).toEqual(['/wasfaty/erxs', '/wasfaty/approvals', '/wasfaty/item-blocks', '/wasfaty/item-block-import', '/wasfaty/stores', '/wasfaty/staff', '/wasfaty/drugs', '/wasfaty/plus-orders'])
    for (const leaf of leaves) {
      expect(isGated(leaf)).toBe(true)
      expect(leaf.routerLink?.startsWith('/wasfaty/')).toBe(true)
    }
  })

  // Review O9: `/wasfaty` opens the first leaf the user may open, not always the Erx look-up.
  it('the area home is the first leaf the grants allow', () => {
    expect(wasfatyHome(holding('WasfatyErxList:03', 'WasfatyStore:03'))).toBe('/wasfaty/erxs')
    expect(wasfatyHome(holding('WasfatyStore:03', 'WasfatyItemMaster:03'))).toBe('/wasfaty/stores')
    expect(wasfatyHome(holding('WasfatyItemMaster:03'))).toBe('/wasfaty/drugs')
    expect(wasfatyHome(holding()), 'no grant: the first page, whose gate says why').toBe('/wasfaty/erxs')
  })

  it('each grant shows its own leaf', () => {
    expect(shown(holding('WasfatyErxList:03'))).toEqual(['/wasfaty/erxs'])
    expect(shown(holding('WasfatyAprList:03'))).toEqual(['/wasfaty/approvals'])
    expect(shown(holding('WasfatyErxList:03', 'WasfatyAprList:03'))).toEqual(['/wasfaty/erxs', '/wasfaty/approvals'])
    expect(shown(holding('WasfatyStore:03'))).toEqual(['/wasfaty/stores'])
    expect(shown(holding('WasfatyStaff:03'))).toEqual(['/wasfaty/staff'])
    expect(shown(holding('WasfatyItemBlockInquiry:03'))).toEqual(['/wasfaty/item-blocks'])
    expect(shown(holding('WasfatyItemBlockImport:03'))).toEqual(['/wasfaty/item-block-import'])
    expect(shown(holding('WasfatyItemMaster:03'))).toEqual(['/wasfaty/drugs'])
  })

  it('WasfatyMenu_HiddenWithoutAnyWasfatyGrant: no grant, a near miss, an errored or pending answer — no group', () => {
    for (const p of [
      holding(),
      holding('WasfatyErxList:06', 'WasfatyAprList:01', 'WasfatyStore:06', 'WasfatyStaff:01', 'WasfatyItemBlockInquiry:06', 'WasfatyItemBlockImport:01', 'WasfatyItemMaster:06', 'WasfatyPlus:03', 'InsuranceInvoiceLookup:03'),
      permissionsFromQuery({ isPending: false, isError: true, data: undefined }),
      permissionsFromQuery({ isPending: true, isError: false, data: undefined }),
    ])
      expect(resolveMenu([WASFATY_MENU], p).items).toEqual([])
  })

  // Oms 1071 (BackOffice spec 5048 D6): the Wasfaty+ order console is its OWN new grant, `WasfatyPlusOrders:03`.
  it('WpOrders_Menu_HiddenWithoutGrant', () => {
    expect(shown(holding('WasfatyPlusOrders:03'))).toEqual(['/wasfaty/plus-orders'])
    // every other Wasfaty grant, and near misses of its own: no Wasfaty+ orders leaf
    const others = holding('WasfatyErxList:03', 'WasfatyAprList:03', 'WasfatyItemBlockInquiry:03', 'WasfatyItemBlockImport:03', 'WasfatyStore:03', 'WasfatyStaff:03', 'WasfatyItemMaster:03', 'WasfatyPlusOrders:06', 'WasfatyPlusOrders:01', 'WasfatyPlus:03')
    expect(shown(others)).not.toContain('/wasfaty/plus-orders')
    for (const p of [holding(), permissionsFromQuery({ isPending: false, isError: true, data: undefined })]) expect(shown(p)).toEqual([])
    expect(wasfatyHome(holding('WasfatyPlusOrders:03'))).toBe('/wasfaty/plus-orders')
    expect(markedLeaf(MENU, '/wasfaty/plus-orders')?.labelKey).toBe('wasfaty-plus-orders:menu.orders')
  })

  it('a reference’s page lights its own leaf', () => {
    expect(markedLeaf(MENU, '/wasfaty/erxs')?.labelKey).toBe('wasfaty-erxs:menu.erxs')
    expect(markedLeaf(MENU, '/wasfaty/approvals')?.labelKey).toBe('wasfaty-approvals:menu.approvals')
    expect(markedLeaf(MENU, '/wasfaty/stores')?.labelKey).toBe('wasfaty-stores:menu.stores')
    expect(markedLeaf(MENU, '/wasfaty/staff')?.labelKey).toBe('wasfaty-staff:menu.staff')
    expect(markedLeaf(MENU, '/wasfaty/item-blocks')?.labelKey).toBe('wasfaty-item-blocks:menu.list')
    expect(markedLeaf(MENU, '/wasfaty/item-block-import')?.labelKey).toBe('wasfaty-item-block-import:menu.import')
    expect(markedLeaf(MENU, '/wasfaty/drugs')?.labelKey).toBe('wasfaty-drugs:menu.drugs')
  })
})

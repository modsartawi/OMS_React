/**
 * Oms 1066 (BackOffice spec 5005) — the Wasfaty area's seven screen grants, one predicate each, off the one permissions
 * answer. Each predicate is its own key's only: no Wasfaty grant implies another, and a missing or errored answer grants
 * nothing (fail closed).
 */
import { describe, expect, it } from 'vitest'
import { permissionsOf, SCREEN_KEYS, type Permissions } from '@/core/permissions'
import {
  canImportItemBlocks,
  canLookUpApprovals,
  canLookUpErxs,
  canManageWasfatyDrugs,
  canManageWasfatyStaff,
  canManageWasfatyStores,
  canOpenWasfatyPlusOrders,
  canViewItemBlocks,
  WASFATY_SCREEN_KEYS,
} from './access'

const PAIRS: [string, (p: Permissions) => boolean][] = [
  ['WasfatyErxList:03', canLookUpErxs],
  ['WasfatyAprList:03', canLookUpApprovals],
  ['WasfatyItemBlockInquiry:03', canViewItemBlocks],
  ['WasfatyItemBlockImport:03', canImportItemBlocks],
  ['WasfatyStore:03', canManageWasfatyStores],
  ['WasfatyStaff:03', canManageWasfatyStaff],
  ['WasfatyItemMaster:03', canManageWasfatyDrugs],
]
const p = (...screens: string[]) => permissionsOf({ screens })

describe('the Wasfaty grants', () => {
  it.each(PAIRS)('%s alone grants its own predicate only', (key, can) => {
    expect(can(p(key))).toBe(true)
    expect(can(p(...PAIRS.map(([k]) => k).filter((k) => k !== key)))).toBe(false)
    expect(can(permissionsOf(null))).toBe(false)
  })

  it('the seven keys are the WPF screens’ own, each a known screen key', () => {
    expect([...WASFATY_SCREEN_KEYS].sort()).toEqual(PAIRS.map(([k]) => k).sort())
    for (const key of WASFATY_SCREEN_KEYS) expect(SCREEN_KEYS).toContain(key)
  })

  it('🚩 a near miss (another command, another rail) grants nothing', () => {
    const near = p('WasfatyErxList:06', 'WasfatyAprList:01', 'WasfatyPlus:03', 'WasfatyDelaysReport:03')
    expect(PAIRS.some(([, can]) => can(near))).toBe(false)
  })

  // Oms 1071 (BackOffice spec 5048 D6): the Wasfaty+ order console's NEW key, not one of the seven WPF screens'.
  it('WasfatyPlusOrders:03 alone opens the Wasfaty+ orders console', () => {
    expect(canOpenWasfatyPlusOrders(p('WasfatyPlusOrders:03'))).toBe(true)
    expect(SCREEN_KEYS).toContain('WasfatyPlusOrders:03')
    expect(WASFATY_SCREEN_KEYS).not.toContain('WasfatyPlusOrders:03' as never)
    expect(canOpenWasfatyPlusOrders(p(...PAIRS.map(([k]) => k), 'WasfatyPlus:03', 'WasfatyPlusOrders:06'))).toBe(false)
    expect(canOpenWasfatyPlusOrders(permissionsOf(null))).toBe(false)
  })
})

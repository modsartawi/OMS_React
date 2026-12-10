/**
 * The Wasfaty area's grants (BackOffice spec 5005 D4, oms 1066), read off the ONE permissions answer (oms 914). Each web
 * screen is gated by its WPF screen's own grant — `BackOfficeScreen[<ControllerID>, 03]`; no new keys are minted, and
 * BackOffice 5006's seed carries every ControllerID. Pure: no React, no `t`. The menu leaf and the page's `ScreenGate`
 * read the same predicate here; the door (`WasfatyWeb/*`, `RequireBackOfficeGrant(<ControllerID>, "03")`) still refuses.
 *
 * 🚩 Fails closed: a pending, failed or malformed answer grants nothing.
 */
import type { Permissions, ScreenKey } from '@/core/permissions'

/** The seven screen grants, one per Wasfaty web screen. */
export const WASFATY_SCREEN_KEYS = [
  'WasfatyErxList:03',
  'WasfatyAprList:03',
  'WasfatyItemBlockInquiry:03',
  'WasfatyItemBlockImport:03',
  'WasfatyStore:03',
  'WasfatyStaff:03',
  'WasfatyItemMaster:03',
] as const satisfies readonly ScreenKey[]

/** Erx look-up by reference (oms 1066, door `WasfatyWeb/Erxs`): `WasfatyErxList:03`. */
export const canLookUpErxs = (p: Permissions): boolean => p.has('WasfatyErxList:03')

/** Approval look-up by reference (oms 1066, doors `WasfatyWeb/Aprs*`): `WasfatyAprList:03`. */
export const canLookUpApprovals = (p: Permissions): boolean => p.has('WasfatyAprList:03')

/** The item block list (oms 1067): `WasfatyItemBlockInquiry:03`. */
export const canViewItemBlocks = (p: Permissions): boolean => p.has('WasfatyItemBlockInquiry:03')

/** The item block import, preview then apply (oms 1067): `WasfatyItemBlockImport:03`. */
export const canImportItemBlocks = (p: Permissions): boolean => p.has('WasfatyItemBlockImport:03')

/** A store's Wasfaty login (oms 1068): `WasfatyStore:03`. */
export const canManageWasfatyStores = (p: Permissions): boolean => p.has('WasfatyStore:03')

/** A pharmacist's Wasfaty login (oms 1068): `WasfatyStaff:03`. */
export const canManageWasfatyStaff = (p: Permissions): boolean => p.has('WasfatyStaff:03')

/**
 * The Wasfaty+ order console (oms 1071, BackOffice spec 5048 D6, doors `WasfatyWeb/WpOrders/*`): `WasfatyPlusOrders:03`.
 * Unlike the seven above it is a NEW key (the console has no WPF screen), so it is not in `WASFATY_SCREEN_KEYS`.
 */
export const canOpenWasfatyPlusOrders = (p: Permissions): boolean => p.has('WasfatyPlusOrders:03')

/** The Wasfaty drug list — block, unblock, review (oms 1069): `WasfatyItemMaster:03`. */
export const canManageWasfatyDrugs = (p: Permissions): boolean => p.has('WasfatyItemMaster:03')

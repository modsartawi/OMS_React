import { Ban, FileCheck2, FileUp, ListChecks, PackageSearch, Pill, Store, UserRound } from 'lucide-react'
import {
  canImportItemBlocks,
  canLookUpApprovals,
  canLookUpErxs,
  canManageWasfatyDrugs,
  canManageWasfatyStaff,
  canManageWasfatyStores,
  canOpenWasfatyPlusOrders,
  canViewItemBlocks,
} from '@/core/wasfaty/access'
import {
  WASFATY_APPROVALS_PATH,
  WASFATY_DRUGS_PATH,
  WASFATY_ERXS_PATH,
  WASFATY_ITEM_BLOCK_IMPORT_PATH,
  WASFATY_ITEM_BLOCKS_PATH,
  WASFATY_PLUS_ORDERS_PATH,
  WASFATY_STAFF_PATH,
  WASFATY_STORES_PATH,
} from '@/core/wasfaty/routes'
import type { Permissions } from '@/core/permissions'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Wasfaty nav group (BackOffice spec 5005 D3, oms 1066): `/wasfaty/*` is a new URL prefix and a new nav group, placed
 * once in `menu-model.ts`, LAST. The group's own label lives in `wasfaty-erxs` (the area's first namespace, `menu.group`);
 * each leaf's label lives in its OWN feature's namespace (`<namespace>:menu.<leaf>`).
 *
 * Each leaf is gated on its own predicate in `@/core/wasfaty/access` (one per WPF screen grant) — 🚩 FAILS CLOSED, and
 * the group drops when no leaf is visible. Each page stands behind its own `ScreenGate` reading the same predicate.
 *
 * ⚠️ To keep parallel slices merge-clean: add your leaf under YOUR ticket's slot comment only.
 */
export const WASFATY_MENU: ShellMenuItem = {
  labelKey: 'wasfaty-erxs:menu.group',
  icon: Pill,
  items: [
    // 1066 · Erx look-up by reference (`/wasfaty/erxs?ref=&open=`), `WasfatyErxList:03`.
    {
      labelKey: 'wasfaty-erxs:menu.erxs',
      icon: Pill,
      routerLink: WASFATY_ERXS_PATH,
      requires: canLookUpErxs,
    },

    // 1066 · Approval look-up by reference (`/wasfaty/approvals?ref=&open=`), `WasfatyAprList:03`.
    {
      labelKey: 'wasfaty-approvals:menu.approvals',
      icon: FileCheck2,
      routerLink: WASFATY_APPROVALS_PATH,
      requires: canLookUpApprovals,
    },

    // 1067 · Item block list (`canViewItemBlocks`) and import (`canImportItemBlocks`).
    {
      labelKey: 'wasfaty-item-blocks:menu.list',
      icon: Ban,
      routerLink: WASFATY_ITEM_BLOCKS_PATH,
      requires: canViewItemBlocks,
    },
    {
      labelKey: 'wasfaty-item-block-import:menu.import',
      icon: FileUp,
      routerLink: WASFATY_ITEM_BLOCK_IMPORT_PATH,
      requires: canImportItemBlocks,
    },

    // 1068 · Wasfaty stores (`canManageWasfatyStores`) and staff (`canManageWasfatyStaff`).
    {
      labelKey: 'wasfaty-stores:menu.stores',
      icon: Store,
      routerLink: WASFATY_STORES_PATH,
      requires: canManageWasfatyStores,
    },
    {
      labelKey: 'wasfaty-staff:menu.staff',
      icon: UserRound,
      routerLink: WASFATY_STAFF_PATH,
      requires: canManageWasfatyStaff,
    },

    // 1069 · Wasfaty drug list (`canManageWasfatyDrugs`).
    {
      labelKey: 'wasfaty-drugs:menu.drugs',
      icon: ListChecks,
      routerLink: WASFATY_DRUGS_PATH,
      requires: canManageWasfatyDrugs,
    },

    // 1071 · Wasfaty+ orders (`canOpenWasfatyPlusOrders`, BackOffice spec 5048); no query string — the term stays off the URL.
    {
      labelKey: 'wasfaty-plus-orders:menu.orders',
      icon: PackageSearch,
      routerLink: WASFATY_PLUS_ORDERS_PATH,
      requires: canOpenWasfatyPlusOrders,
    },
  ],
}

/**
 * Where `/wasfaty` lands (review O9): the first leaf, in menu order, the user's grants allow. With none, the first leaf —
 * its own gate then says which grant is missing.
 */
export function wasfatyHome(p: Permissions): string {
  const leaves = WASFATY_MENU.items ?? []
  const open = leaves.find((leaf) => leaf.routerLink && leaf.requires?.(p))
  return open?.routerLink ?? WASFATY_ERXS_PATH
}

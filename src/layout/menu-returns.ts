import { ArchiveRestore, KeyRound, PackageOpen, Undo2 } from 'lucide-react'
// 4224 · the Parked returns screen's OWN grant (BackOffice 4218's seed, `ParkedReturns:03`)
import { canViewParkedReturns } from '@/features/returns/parked-returns/access'
// 4541 · the Return pincode screen's OWN grant (BackOffice 4540's seed, `ReturnPincode:03`)
import { canViewReturnPincode } from '@/features/returns/return-pincode/access'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The Returns nav group (BackOffice spec 4212, ticket 4224): `/returns/*` is a new URL prefix and a new nav group, placed
 * once in `menu-model.ts`. Every label lives in `parked-returns` (the area's first feature holds the area's words,
 * `menu.*`).
 *
 * Each leaf is gated on its own predicate of the one permissions answer — 🚩 FAILS CLOSED, and the group drops when no
 * leaf is visible. Each page stands behind its own `ScreenGate` reading the same predicate.
 */
export const RETURNS_MENU: ShellMenuItem = {
  labelKey: 'parked-returns:menu.group',
  icon: Undo2,
  items: [
    // 4224 · Parked returns (`/returns/parked`)
    {
      labelKey: 'parked-returns:menu.parked',
      icon: PackageOpen,
      routerLink: '/returns/parked',
      requires: canViewParkedReturns,
    },
    // 4226 · Parked rule returns (`/returns/rule-returns`): the same view right; Un-park inside needs `ParkedReturns:06`.
    {
      labelKey: 'parked-returns:menu.ruleReturns',
      icon: ArchiveRestore,
      routerLink: '/returns/rule-returns',
      requires: canViewParkedReturns,
    },
    // 4541 · Return pincode (`/returns/pincode`): its own view right; the after-time choice inside needs
    // `ReturnPincode:AFTERTIME`. Its label lives in its own namespace.
    {
      labelKey: 'return-pincode:menu.pincode',
      icon: KeyRound,
      routerLink: '/returns/pincode',
      requires: canViewReturnPincode,
    },
  ],
}

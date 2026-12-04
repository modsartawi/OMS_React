import { ReceiptText, ScanSearch } from 'lucide-react'
// 1013 · the POS transaction console's OWN grant (BackOffice 4696's seed, `PosTransactionConsole:03`)
import { canViewPosTransactions } from '@/features/pos/transactions/access'
// Type-only: `menu-model` imports this module, so a value import would be a cycle.
import type { ShellMenuItem } from './menu-model'

/**
 * The POS nav group (BackOffice spec 4695, oms 1013): `/pos/*` is a new URL prefix and a new nav group, placed once in
 * `menu-model.ts` after Mini POS / Returns. Every label lives in `pos-transactions` (the area's first feature holds the
 * area's words, `menu.*`).
 *
 * Each leaf is gated on its own predicate of the one permissions answer — 🚩 FAILS CLOSED, and the group drops when no
 * leaf is visible. Each page stands behind its own `ScreenGate` reading the same predicate.
 *
 * ⚠️ To keep parallel slices merge-clean: add your leaf under YOUR ticket's slot comment only.
 */
export const POS_MENU: ShellMenuItem = {
  labelKey: 'pos-transactions:menu.group',
  icon: ReceiptText,
  items: [
    // 1013 · Transactions (`/pos/transactions`; a transaction's console `/pos/transactions/:transactionId` lights it)
    {
      labelKey: 'pos-transactions:menu.transactions',
      icon: ScanSearch,
      routerLink: '/pos/transactions',
      activePrefix: '/pos/transactions',
      requires: canViewPosTransactions,
    },
  ],
}

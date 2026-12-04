/**
 * The POS transaction console's grants (ticket 1013, BackOffice spec 4695), read off the ONE permissions answer (oms 914).
 * BackOffice 4696's seed: the CONTROLLER `PosTransactionConsole`, COMMAND `03` (view) and `06` (raw); the SingleRoles
 * `POS_TRANSACTION_CONSOLE` (03) and `POS_TRANSACTION_CONSOLE_RAW` (03 + 06), both bound to nobody.
 * Apart from `./api` so the menu, which imports it eagerly, costs the main bundle only this.
 *
 * 🚩 Fails closed: a pending, failed or malformed answer grants nothing. The gate hides; the door still refuses.
 */
import type { Permissions } from '@/core/permissions'
import { canViewPosTransactions } from '@/core/pos-transactions/access'

/** `PosTransactionConsole:03` (View): the search, the console and the menu leaf. In `core/` since 1015: the OMS delivery
 *  page's Invoice link reads it too. */
export { canViewPosTransactions }

/**
 * `PosTransactionConsole:06` (Raw): the Raw tab (ticket 1014). Read only beside the view key — the tab lives inside the
 * console, and the raw role carries both.
 */
export const canSeeRaw = (p: Permissions): boolean => canViewPosTransactions(p) && p.has('PosTransactionConsole:06')

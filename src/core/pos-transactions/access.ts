/**
 * The POS transaction console's view grant and address (ticket 1013, lifted to `core/` by 1015; BackOffice spec 4695).
 *
 * In `core/` because two features read them: the console itself (`features/pos/transactions`) and the OMS delivery page's
 * back-link to the invoice that billed the delivery (`features/oms/document`), and a feature may never import another.
 *
 * 🚩 Fails closed: a pending, failed or malformed permissions answer grants nothing. The gate hides; the door refuses.
 */
import type { Permissions } from '@/core/permissions'

/** `PosTransactionConsole:03` (View): the search, the console, the menu leaf and the delivery page's Invoice link. */
export const canViewPosTransactions = (p: Permissions): boolean => p.has('PosTransactionConsole:03')

/** The console's search page. */
export const POS_TRANSACTIONS_PATH = '/pos/transactions'

/** One transaction's console; `tab` opens a tab (`?tab=`). */
export const posTransactionPath = (transactionId: string, tab?: string) =>
  `${POS_TRANSACTIONS_PATH}/${encodeURIComponent(transactionId)}${tab ? `?tab=${encodeURIComponent(tab)}` : ''}`

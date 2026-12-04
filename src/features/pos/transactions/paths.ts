/** The POS transaction console's addresses (ticket 1013). The route file (`app/pos-routes.tsx`) is the other half. Kept in
 *  `core/` since 1015, because the OMS delivery page links to a transaction's console too. */
import { POS_TRANSACTIONS_PATH, posTransactionPath } from '@/core/pos-transactions/access'

export const SEARCH_PATH = POS_TRANSACTIONS_PATH

/** One transaction's console; `tab` opens a tab (`?tab=`). */
export const consolePath = posTransactionPath

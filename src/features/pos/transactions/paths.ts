/** The POS transaction console's addresses (ticket 1013). The route file (`app/pos-routes.tsx`) is the other half. */
export const SEARCH_PATH = '/pos/transactions'

/** One transaction's console; `tab` opens a tab (`?tab=`). */
export const consolePath = (transactionId: string, tab?: string) => `${SEARCH_PATH}/${encodeURIComponent(transactionId)}${tab ? `?tab=${encodeURIComponent(tab)}` : ''}`

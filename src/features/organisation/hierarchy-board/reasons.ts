/**
 * The organisation reason catalogue, client side (ticket 1002). 🚩 OWNER TO CONFIRM: the server keeps no catalogue —
 * `reasonCode` is free text of at most 30 characters (`D/OrgChangeLogLine.cs:34`) — so these are prototype 4408's
 * reasons as client codes with EN/AR labels under `dialog.reasonCode.<code>`. Each code fits the 30 characters.
 */
export const REASON_CODES = ['REORGANISATION', 'NEW_STORE', 'LEAVE', 'LEFT_COMPANY', 'PROMOTION_TRANSFER', 'CORRECTION', 'OTHER'] as const
export type ReasonCode = (typeof REASON_CODES)[number]

export const isKnownReason = (code: string): code is ReasonCode => (REASON_CODES as readonly string[]).includes(code)

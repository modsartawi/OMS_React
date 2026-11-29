/**
 * The return-pincode page's pure half (BackOffice ticket 4541, spec 4536 D9): what it offers and what it sends. No React,
 * no `t`. Show and hide only — the server decides every verdict, and Send re-runs it (D10): nothing here judges an
 * invoice, its age or a mobile.
 */
import type { PincodeType, ReturnPincodeInvoice, ReturnPincodeRequest } from '@/core/models/return-pincode'

/** Load may be pressed with a store and an invoice number. */
export const canLoad = (storeCode: string, trxNumber: string): boolean => storeCode.trim() !== '' && trxNumber.trim() !== ''

/** Within time always; after time only with `ReturnPincode:AFTERTIME`. */
export const pincodeTypeChoices = (canAfterTime: boolean): PincodeType[] => (canAfterTime ? ['I', 'A'] : ['I'])

/** Within inside the window, after outside it — but never a choice the page does not offer. */
export function defaultPincodeType(invoice: Pick<ReturnPincodeInvoice, 'isWithinReturnWindow'>, canAfterTime: boolean): PincodeType {
  return !invoice.isWithinReturnWindow && canAfterTime ? 'A' : 'I'
}

/**
 * The type Check and the picker use: the agent's choice once made (and still offered), else the loaded invoice's own
 * default. Derived, not set by an effect after Load, so the first Check already carries it — an out-of-window invoice is
 * checked once, never first with a stale within-time. An agent without the after-time grant is checked as within-time,
 * and the server's `RTP-00016` refusal is what the page shows.
 */
export function effectivePincodeType(
  invoice: Pick<ReturnPincodeInvoice, 'isWithinReturnWindow'>,
  chosen: PincodeType | null,
  canAfterTime: boolean,
): PincodeType {
  return chosen !== null && pincodeTypeChoices(canAfterTime).includes(chosen) ? chosen : defaultPincodeType(invoice, canAfterTime)
}

/** Check's body for the loaded invoice and the effective type, or null with nothing loaded. */
export function checkRequest(
  invoice: Pick<ReturnPincodeInvoice, 'storeCode' | 'trxNumber' | 'isWithinReturnWindow'> | null,
  chosen: PincodeType | null,
  canAfterTime: boolean,
): ReturnPincodeRequest | null {
  return invoice ? checkBody(invoice, effectivePincodeType(invoice, chosen, canAfterTime)) : null
}

/** The server's hours as days, one decimal (the window is 168 h = 7 days). */
export const ageDays = (hours: number): number => Math.round((hours / 24) * 10) / 10

/** Check's body: the loaded invoice's own keys and the chosen type; Check ignores the mobile. */
export const checkBody = (invoice: Pick<ReturnPincodeInvoice, 'storeCode' | 'trxNumber'>, pincodeType: PincodeType): ReturnPincodeRequest => ({
  storeCode: invoice.storeCode,
  trxNumber: invoice.trxNumber,
  mobile: '',
  pincodeType,
})

/**
 * Send may be pressed with a loaded invoice, a typed mobile and a type the page offers — never twice at once. The mobile
 * is sent as typed (trimmed): its validity is the server's (`RTP-00012`).
 */
export function sendCommit({
  invoice,
  mobile,
  pincodeType,
  canAfterTime,
  pending,
}: {
  invoice: Pick<ReturnPincodeInvoice, 'storeCode' | 'trxNumber'> | null
  mobile: string
  pincodeType: PincodeType
  canAfterTime: boolean
  pending: boolean
}): { canSend: boolean; body: ReturnPincodeRequest | null } {
  const m = mobile.trim()
  if (pending || !invoice || m === '' || !pincodeTypeChoices(canAfterTime).includes(pincodeType)) return { canSend: false, body: null }
  return { canSend: true, body: { ...checkBody(invoice, pincodeType), mobile: m } }
}

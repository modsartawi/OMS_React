/**
 * The return-pincode doors' answers, read FIELD BY FIELD (BackOffice ticket 4541; contract BackOffice 4540). Nothing is
 * spread from the wire: a missing text reads '', a missing number 0, a flag that is not an explicit `true` false.
 */
import type { ReturnPincodeCheck, ReturnPincodeInvoice, ReturnPincodeSent } from '@/core/models/return-pincode'

type Raw = Record<string, unknown>

const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const yes = (v: unknown): boolean => v === true
const orNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const raw = (v: unknown): Raw => (isRaw(v) ? v : {})

/** `GET ReturnPincodeWeb/Invoice/{storeCode}/{trxNumber}`. */
export function readInvoice(answer: unknown): ReturnPincodeInvoice {
  const r = raw(answer)
  return {
    storeCode: str(r.storeCode),
    trxNumber: str(r.trxNumber),
    documentType: str(r.documentType),
    refDocumentType: str(r.refDocumentType),
    isSalesInvoice: yes(r.isSalesInvoice),
    soldAt: str(r.soldAt),
    hoursSinceSale: num(r.hoursSinceSale),
    returnWindowHours: num(r.returnWindowHours),
    isWithinReturnWindow: yes(r.isWithinReturnWindow),
    memberMobile: str(r.memberMobile),
    isNewPos: yes(r.isNewPos),
  }
}

/** `POST ReturnPincodeWeb/Check` — anything but an explicit `allowed: true` is a refusal. */
export function readCheck(answer: unknown): ReturnPincodeCheck {
  const r = raw(answer)
  return { allowed: yes(r.allowed), errorCode: orNull(r.errorCode), message: orNull(r.message) }
}

/** `POST ReturnPincodeWeb/Generate`. */
export function readSent(answer: unknown): ReturnPincodeSent {
  const r = raw(answer)
  return {
    storeCode: str(r.storeCode),
    trxNumber: str(r.trxNumber),
    pincode: str(r.pincode),
    mobile: str(r.mobile),
    pincodeType: str(r.pincodeType),
  }
}

/**
 * The return-pincode doors' shapes (BackOffice ticket 4540's `## Contract`, spec 4536 D9-D10): cookie-session routes
 * under `ReturnPincodeWeb/*`, every answer camelCase in the usual envelope.
 */

/** `I` within the return window, `A` after it (the latter needs `ReturnPincode:AFTERTIME`). */
export type PincodeType = 'I' | 'A'

/** `GET ReturnPincodeWeb/Invoice/{storeCode}/{trxNumber}` — the loaded invoice, measured against the server's local now. */
export interface ReturnPincodeInvoice {
  storeCode: string
  trxNumber: string
  /** The `RetailDocumentType` name: Cash, Employee, Gift, Credit, Insurance, ... */
  documentType: string
  /** The platform order kind (HungerStation / Deliverect), else ''. */
  refDocumentType: string
  isSalesInvoice: boolean
  /** Local wall-clock, no offset. */
  soldAt: string
  hoursSinceSale: number
  returnWindowHours: number
  isWithinReturnWindow: boolean
  /** '' when the sale has no member mobile. */
  memberMobile: string
  isNewPos: boolean
}

/** `POST ReturnPincodeWeb/Check` — the verdict Send would reach, without minting. A preview only. */
export interface ReturnPincodeCheck {
  allowed: boolean
  errorCode: string | null
  message: string | null
}

/** The body of Check and Generate. Check ignores `mobile`. */
export interface ReturnPincodeRequest {
  storeCode: string
  trxNumber: string
  mobile: string
  pincodeType: PincodeType
}

/** `POST ReturnPincodeWeb/Generate` — the minted code and where its SMS went. */
export interface ReturnPincodeSent {
  storeCode: string
  trxNumber: string
  pincode: string
  mobile: string
  pincodeType: string
}

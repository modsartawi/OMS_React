/**
 * The return-pincode doors (BackOffice ticket 4541; contract BackOffice 4540, `ReturnPincodeWeb/*`, cookie-session only,
 * behind `[ReturnPincode,03]`). Every call goes through `@/core/api` (api-envelope rule); every answer is read field by
 * field (`./wire`). A refusal is a business `ApiError` carrying an `RTP-000nn` code (`./labels`).
 */
import { api } from '@/core/api'
import type { ReturnPincodeCheck, ReturnPincodeInvoice, ReturnPincodeRequest, ReturnPincodeSent } from '@/core/models/return-pincode'
import { readCheck, readInvoice, readSent } from './wire'

const DOOR = 'ReturnPincodeWeb'

/** Every read sits under this prefix. */
export const RETURN_PINCODE_KEY = ['return-pincode'] as const
export const invoiceKey = (storeCode: string, trxNumber: string) => [...RETURN_PINCODE_KEY, 'invoice', storeCode, trxNumber] as const
export const checkKey = (request: ReturnPincodeRequest) =>
  [...RETURN_PINCODE_KEY, 'check', request.storeCode, request.trxNumber, request.pincodeType] as const

export const returnPincodeApi = {
  /** `GET ReturnPincodeWeb/Invoice/{storeCode}/{trxNumber}` — the invoice's facts (`RTP-00001` when there is none). */
  async invoice(storeCode: string, trxNumber: string): Promise<ReturnPincodeInvoice> {
    const path = `${DOOR}/Invoice/${encodeURIComponent(storeCode.trim())}/${encodeURIComponent(trxNumber.trim())}`
    return readInvoice(await api.get<unknown>(path))
  },

  /** `POST ReturnPincodeWeb/Check` — the verdict Send would reach, without minting: a refusal is data, with 200. */
  async check(request: ReturnPincodeRequest): Promise<ReturnPincodeCheck> {
    return readCheck(await api.post<unknown>(`${DOOR}/Check`, request))
  },

  /** `POST ReturnPincodeWeb/Generate` — mints the code and queues its SMS; the server re-runs the whole verdict first. */
  async generate(request: ReturnPincodeRequest): Promise<ReturnPincodeSent> {
    return readSent(await api.post<unknown>(`${DOOR}/Generate`, request))
  },
}

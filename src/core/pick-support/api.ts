/**
 * The Pick support console's door calls (ticket 496, BackOffice brief 2691; doors 2687–2690).
 * They live in `core/` rather than with the console because Document Details (ticket 499) reads
 * the same diagnosis, and a feature may not import another (`feature-structure`). The precedent
 * is `@/core/attachments`.
 *
 * Through `@/core/api` (`api-envelope`): the envelope, the error taxonomy and 401 are its.
 * 🚩 The doors are built but not confirmed deployed: every proof until ticket 500 is a stub of
 * the brief's JSON.
 */
import { api } from '@/core/api'
import type {
  PickSupportCensus,
  PickSupportCensusParams,
  PickSupportDiagnosis,
  PickSupportDocumentAttempts,
  PickSupportHoldLedger,
  PickSupportSerialLife,
  PickSupportStoreDay,
  PickSupportStoreDayParams,
  PickSupportFixRequest,
  PickSupportFixResult,
  PickSupportResolution,
  PickSupportRepairRequest,
  PickSupportRepairResult,
  PickSupportSwapSerialRequest,
  PickSerialConflicts,
  PickSerialWaiverRequest,
  PickSupportMoveRequest,
  PickSupportSerialConflictsParams,
} from '@/core/models/pick-support'

export const pickSupportApi = {
  /**
   * `GET PickSupport/Resolve?key=` — any number a store sent to its deliveries (and, for a
   * serial, the documents holding it). `matched: false` is a 200 carrying the server's sentence,
   * not an error. A blank key is refused `PICK-00003`; the caller never sends one.
   */
  resolve(key: string): Promise<PickSupportResolution> {
    return api.get<PickSupportResolution>('PickSupport/Resolve', { key })
  },

  /**
   * `GET PickSupport/StuckNow?store=&shape=` (ticket 498) — every delivery stuck now, one row per
   * delivery per shape. Read afresh on every call: there is no background job behind it. A shape
   * that is not one of the three codes is refused `PICK-00003`.
   */
  stuckNow(params: PickSupportCensusParams): Promise<PickSupportCensus> {
    return api.get<PickSupportCensus>('PickSupport/StuckNow', params)
  },

  /** `GET PickSupport/Delivery/{deliveryNo}` — the diagnosis. Unknown → `PICK-00002`. */
  delivery(deliveryNo: string): Promise<PickSupportDiagnosis> {
    return api.get<PickSupportDiagnosis>(`PickSupport/Delivery/${encodeURIComponent(deliveryNo)}`)
  },

  /**
   * `POST PickSupport/Delivery/{deliveryNo}/Fix` (ticket 497) — a shape's one fix, which the
   * server applies only while the delivery is still in that shape (`PICK-00224` otherwise). The
   * body is `{ shape, reason, complaintRef }` and nothing else: the session is the actor.
   */
  fix(deliveryNo: string, body: PickSupportFixRequest): Promise<PickSupportFixResult> {
    return api.post<PickSupportFixResult>(`PickSupport/Delivery/${encodeURIComponent(deliveryNo)}/Fix`, body)
  },

  /**
   * `GET PickSupport/Serial?gtin=&serial=` (spec 5019, BackOffice 5025) — a serial's life. Without the serial grant the
   * server looks nothing up and answers `serialWithheld: true`. A blank serial is refused `PICK-00003`.
   */
  serialLife(gtin: string, serial: string): Promise<PickSupportSerialLife> {
    return api.get<PickSupportSerialLife>('PickSupport/Serial', { gtin, serial })
  },

  /** `GET PickSupport/Document/{documentNo}/Attempts` (BackOffice 5025). Unknown document → `PICK-00001`. */
  attempts(documentNo: string): Promise<PickSupportDocumentAttempts> {
    return api.get<PickSupportDocumentAttempts>(`PickSupport/Document/${encodeURIComponent(documentNo)}/Attempts`)
  },

  /** `GET PickSupport/Document/{documentNo}/Holds` (BackOffice 5025). Unknown document → `PICK-00001`. */
  holdLedger(documentNo: string): Promise<PickSupportHoldLedger> {
    return api.get<PickSupportHoldLedger>(`PickSupport/Document/${encodeURIComponent(documentNo)}/Holds`)
  },

  /**
   * `GET PickSupport/StoreDay?store=&date=&source=&state=` (BackOffice 5026) — a store's picks for one day, newest first.
   * A blank store, or an unknown source or state, is refused `PICK-00003`.
   */
  storeDay(params: PickSupportStoreDayParams): Promise<PickSupportStoreDay> {
    return api.get<PickSupportStoreDay>('PickSupport/StoreDay', params)
  },

  // Spec 5019 — the named repairs (ADR 0159), each behind `PickSupportRepair,06` and each `{ reason, complaintRef }` at
  // least. A later repair adds its door here and its entry in `repair.ts`.

  /** `POST PickSupport/Document/{documentNo}/Unvoid` (BackOffice 5020, oms 1074). Refusals `PICK-00238`–`00243`, `00225`. */
  unvoid(documentNo: string, body: PickSupportRepairRequest): Promise<PickSupportRepairResult> {
    return api.post<PickSupportRepairResult>(`PickSupport/Document/${encodeURIComponent(documentNo)}/Unvoid`, body)
  },

  /**
   * `POST PickSupport/Document/{documentNo}/Unit/{lineNumber}/{pickIndex}/SwapSerial` (BackOffice 5024, oms 1076). A
   * non-blank `scannedText` wins (sent with its GS kept); else the four fields. Refusals `PICK-00248`–`00252`, `00003`.
   */
  swapSerial(documentNo: string, lineNumber: number, pickIndex: number, body: PickSupportSwapSerialRequest): Promise<PickSupportRepairResult> {
    return api.post<PickSupportRepairResult>(
      `PickSupport/Document/${encodeURIComponent(documentNo)}/Unit/${lineNumber}/${pickIndex}/SwapSerial`,
      body,
    )
  },

  /**
   * `POST PickSupport/Document/{documentNo}/Waiver` (BackOffice 5023, oms 1079) — the serial-conflict waiver on one unit.
   * `scannedText` is sent with its GS kept. Refusals `PICK-00244`–`00247`, `00225`, `00238`.
   */
  waiveSerial(documentNo: string, body: PickSerialWaiverRequest): Promise<PickSupportRepairResult> {
    return api.post<PickSupportRepairResult>(`PickSupport/Document/${encodeURIComponent(documentNo)}/Waiver`, body)
  },

  /** `POST PickSupport/Document/{documentNo}/Reopen` (BackOffice 5029, oms 1081) — COMPLETE → OPEN. Refusal `PICK-00253`. */
  reopen(documentNo: string, body: PickSupportRepairRequest): Promise<PickSupportRepairResult> {
    return api.post<PickSupportRepairResult>(`PickSupport/Document/${encodeURIComponent(documentNo)}/Reopen`, body)
  },

  /**
   * `POST PickSupport/Document/{documentNo}/Line/{lineNumber}/Unit/{pickIndex}/Remove` (BackOffice 5030, oms 1082) — one
   * unit unpicked, its hold released. Refusals `PICK-00255` (ended / consumed), `PICK-00256` (no such unit).
   */
  removeUnit(documentNo: string, lineNumber: number, pickIndex: number, body: PickSupportRepairRequest): Promise<PickSupportRepairResult> {
    return api.post<PickSupportRepairResult>(
      `PickSupport/Document/${encodeURIComponent(documentNo)}/Line/${lineNumber}/Unit/${pickIndex}/Remove`,
      body,
    )
  },

  /**
   * `POST PickSupport/Document/{documentNo}/Move` (BackOffice 5031, oms 1083) — a live approval pick to another store.
   * Refusals `PICK-00257`–`00260`, `00218`, `00003`.
   */
  moveStore(documentNo: string, body: PickSupportMoveRequest): Promise<PickSupportRepairResult> {
    return api.post<PickSupportRepairResult>(`PickSupport/Document/${encodeURIComponent(documentNo)}/Move`, body)
  },

  /**
   * `GET PickSupport/SerialConflicts?from=&to=` (BackOffice 5027, oms 1080) — every waiver in the window, newest first,
   * behind `PickSupport,03`; serials only with `PickSupportSerial,03` (`serialWithheld`). Reversed window → `PICK-00003`.
   */
  serialConflicts(params: PickSupportSerialConflictsParams): Promise<PickSerialConflicts> {
    return api.get<PickSerialConflicts>('PickSupport/SerialConflicts', params)
  },
}

/**
 * The query keys, under one root so a later write (497's fix) can invalidate every read of a
 * delivery at once. No long `staleTime` anywhere: support reads the delivery as it is now.
 */
export const pickSupportKeys = {
  all: ['pick-support'] as const,
  resolve: (key: string) => ['pick-support', 'resolve', key] as const,
  delivery: (deliveryNo: string) => ['pick-support', 'delivery', deliveryNo] as const,
  /** Every diagnosis read, whichever delivery. */
  deliveries: ['pick-support', 'delivery'] as const,
  census: (params: PickSupportCensusParams) => ['pick-support', 'census', params.store ?? '', params.shape ?? ''] as const,
  serialLife: (gtin: string, serial: string) => ['pick-support', 'serial-life', gtin, serial] as const,
  attempts: (documentNo: string) => ['pick-support', 'attempts', documentNo] as const,
  holdLedger: (documentNo: string) => ['pick-support', 'hold-ledger', documentNo] as const,
  serialConflicts: (p: PickSupportSerialConflictsParams) => ['pick-support', 'serial-conflicts', p.from ?? '', p.to ?? ''] as const,
  storeDay: (p: PickSupportStoreDayParams) => ['pick-support', 'store-day', p.store, p.date, p.source ?? '', p.state ?? ''] as const,
}

/** The diagnosis query's options — shared by the console and Document Details (499). */
export function pickSupportDiagnosisQuery(deliveryNo: string) {
  return {
    queryKey: pickSupportKeys.delivery(deliveryNo),
    queryFn: () => pickSupportApi.delivery(deliveryNo),
    retry: false,
  } as const
}

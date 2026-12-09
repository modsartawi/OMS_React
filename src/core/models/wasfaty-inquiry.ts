/**
 * The Wasfaty inquiry answers (BackOffice spec 5005, ticket 5011's wire contract; oms 1066), read field by field. A field
 * the server left out reads as its empty value — never `undefined` on screen, never a throw — and nothing beyond the
 * agreed fields is kept.
 *
 * Doors (cookie session, `BackOfficeScreen[<grant>, 03]`):
 * - `GET WasfatyWeb/Erxs?reference=` (`WasfatyErxList`) → `WasfatyErxDto[]`; `[]` = nothing found.
 * - `GET WasfatyWeb/Aprs?reference=` (`WasfatyAprList`) → `WasfatyAprDto[]`; `[]` = nothing found.
 * - `GET WasfatyWeb/Aprs/{id}/View` (`WasfatyAprList`) → `AvAuthViewModel | null`, only for a row whose `model` is null.
 *
 * Dates are the Wasfaty service's own local wall-clock values, passed through unconverted (no-utc-time).
 */

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const bool = (v: unknown): boolean => v === true
const list = <T>(v: unknown, read: (x: unknown) => T): T[] => (Array.isArray(v) ? v.map(read) : [])
const strings = (v: unknown): string[] => list(v, str).filter((s) => s !== '')

// ---------------------------------------------------------------------------------------------------------------------
// Erx

export interface ErxPatient {
  fullName: string
  gender: string
  age: number
  memberId: string
  nationalIdNumber: string
  contactNumber: string
  dateOfBirth: string
}

export interface ErxVitalSign {
  type: string
  value: string
  valueType: string
}

export interface ErxEncounter {
  facilityId: string
  type: string
  vitalSigns: ErxVitalSign[]
  allergyCodes: string[]
}

export interface ErxDiagnosis {
  type: string
  code: string
  description: string
}

/** A brand the prescribed generic may be dispensed as. The trade alternatives are the mapped ones (server-side). */
export interface ErxBrand {
  itemNumber: string
  code: string
  tradeName: string
  description: string
  price: number
  unitType: string
  company: string
}

/** One prescribed drug (an activity). */
export interface ErxDrug {
  id: string
  code: string
  genericName: string
  quantity: number
  duration: number
  refills: number
  route: string
  prn: boolean
  start: string
  instructions: string
  arabicInstructions: string
  /** `brandItems` where `isMapped` — the WPF trade list, computed by the server. */
  tradeAlternatives: ErxBrand[]
}

export interface ErxModel {
  erxId: string
  success: boolean
  message: string
  userMessage: string
  transactionDate: string
  payerId: string
  prescriptionId: string
  clinician: string
  comments: string
  patient: ErxPatient
  encounter: ErxEncounter
  diagnoses: ErxDiagnosis[]
  drugs: ErxDrug[]
}

export interface WasfatyErxRow {
  id: number
  storeCode: string
  staffId: string
  erxId: string
  patientId: string
  reference: string
  actionDateTime: string
  statusCode: number
  message: string
  success: boolean
  /** The embedded drill-down (WPF reads the same); null when the service sent none. */
  model: ErxModel | null
}

function readBrand(v: unknown): ErxBrand {
  const o = obj(v)
  return {
    itemNumber: str(o.itemNumber),
    code: str(o.code),
    tradeName: str(o.tradeName),
    description: str(o.description),
    price: num(o.price),
    unitType: str(o.unitType),
    company: str(o.company),
  }
}

function readDrug(v: unknown): ErxDrug {
  const o = obj(v)
  return {
    id: str(o.id),
    code: str(o.code),
    genericName: str(o.genericName),
    quantity: num(o.quantity),
    duration: num(o.duration),
    refills: num(o.refills),
    route: str(o.roaDesc),
    prn: bool(o.prn),
    start: str(o.start),
    instructions: str(o.instructions),
    arabicInstructions: str(o.arabicInstructions),
    tradeAlternatives: list(o.tradeAlternatives, readBrand),
  }
}

function readErxModel(v: unknown): ErxModel | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = obj(v)
  const entity = obj(o.entity)
  const header = obj(entity.header)
  const rx = obj(entity.prescription)
  const patient = obj(rx.patient)
  const encounter = obj(rx.encounter)
  return {
    erxId: str(o.erxId),
    success: bool(o.success),
    message: str(o.message),
    userMessage: str(o.userMessage),
    transactionDate: str(header.transactionDate),
    payerId: str(header.payerID),
    prescriptionId: str(rx.id),
    clinician: str(rx.clinician),
    comments: str(rx.comments),
    patient: {
      fullName: str(patient.fullName),
      gender: str(patient.gender),
      age: num(patient.age),
      memberId: str(patient.memberID),
      nationalIdNumber: str(patient.nationalIDNumber),
      contactNumber: str(patient.contactNumber),
      dateOfBirth: str(patient.dateOfBirth),
    },
    encounter: {
      facilityId: str(encounter.facilityID),
      type: str(encounter.type),
      vitalSigns: list(encounter.vitalSigns, (s) => {
        const x = obj(s)
        return { type: str(x.vitalSignsType), value: str(x.vitalSignsValue), valueType: str(x.vitalSignsValueType) }
      }),
      allergyCodes: strings(encounter.allergyCodes),
    },
    diagnoses: list(rx.diagnosis, (d) => {
      const x = obj(d)
      return { type: str(x.type), code: str(x.code), description: str(x.description) }
    }),
    drugs: list(rx.activity, readDrug),
  }
}

export function readErxRow(v: unknown): WasfatyErxRow {
  const o = obj(v)
  return {
    id: num(o.id),
    storeCode: str(o.storeCode),
    staffId: str(o.staffId),
    erxId: str(o.erxId),
    patientId: str(o.patientId),
    reference: str(o.reference),
    actionDateTime: str(o.actionDateTime),
    statusCode: num(o.statusCode),
    message: str(o.message),
    success: bool(o.success),
    model: readErxModel(o.model),
  }
}

export const readErxRows = (v: unknown): WasfatyErxRow[] => list(v, readErxRow)

// ---------------------------------------------------------------------------------------------------------------------
// Approval

export interface AprDiagnosis {
  type: string
  code: string
}

export interface AprActivity {
  id: string
  itemNumber: string
  description: string
  quantity: number
  packQuantity: number
  packType: string
  net: number
  list: number
  patientShare: number
  paymentAmount: number
  denialCode: string
  denialDescription: string
  approved: boolean
  comments: string
  instructions: string
}

/** The approval's authorization view (`AvAuthViewModel`): read-only. */
export interface AprModel {
  success: boolean
  message: string
  userMessage: string
  transactionDate: string
  payerId: string
  result: string
  authorizationId: string
  payerAuthorizationId: string
  denialCode: string
  start: string
  end: string
  patientName: string
  contactNumber: string
  limit: number
  comments: string
  facilityId: string
  encounterType: string
  diagnoses: AprDiagnosis[]
  activities: AprActivity[]
}

export interface WasfatyAprRow {
  id: number
  storeCode: string
  staffId: string
  patientId: string
  reference: string
  actionDateTime: string
  erxId: string
  aprId: string
  entityId: string
  refId: string
  statusCode: number
  message: string
  success: boolean
  status: string
  downloaded: boolean
  downloadedTime: string
  lastDownloadAttempt: string
  flaggedDownload: boolean
  flaggedDownloadTime: string
  claimSubmission: boolean
  cancelled: boolean
  cancelledTime: string
  approved: boolean
  partially: boolean
  canDispensed: boolean
  cancelledAttemptCount: number
  downloadAttemptCount: number
  /** The embedded drill-down; null → ask `WasfatyWeb/Aprs/{id}/View`. */
  model: AprModel | null
}

function readActivity(v: unknown): AprActivity {
  const o = obj(v)
  return {
    id: str(o.id),
    itemNumber: str(o.itemNumber),
    description: str(o.description),
    quantity: num(o.quantity),
    packQuantity: num(o.packQuantity),
    packType: str(o.packType),
    net: num(o.net),
    list: num(o.list),
    patientShare: num(o.patientShare),
    paymentAmount: num(o.paymentAmount),
    denialCode: str(o.denialCode),
    denialDescription: str(o.denialDescription),
    approved: bool(o.approved),
    comments: str(o.comments),
    instructions: str(o.tradeSelectedInstructions) || str(o.selectedInstructions) || str(o.instructions),
  }
}

export function readAprModel(v: unknown): AprModel | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = obj(v)
  const entity = obj(o.entity)
  const header = obj(entity.header)
  const auth = obj(entity.authorization)
  const encounter = obj(auth.encounter)
  return {
    success: bool(o.success),
    message: str(o.message),
    userMessage: str(o.userMessage),
    transactionDate: str(header.transactionDate),
    payerId: str(header.payerID),
    result: str(auth.result),
    authorizationId: str(auth.id),
    payerAuthorizationId: str(auth.idPayer),
    denialCode: str(auth.denialCode),
    start: str(auth.start),
    end: str(auth.end),
    patientName: str(auth.patientName),
    contactNumber: str(auth.contactNumber),
    limit: num(auth.limit),
    comments: str(auth.comments),
    facilityId: str(encounter.facilityID),
    encounterType: str(encounter.type),
    diagnoses: list(auth.diagnosis, (d) => {
      const x = obj(d)
      return { type: str(x.type), code: str(x.code) }
    }),
    activities: list(auth.activity, readActivity),
  }
}

export function readAprRow(v: unknown): WasfatyAprRow {
  const o = obj(v)
  return {
    id: num(o.id),
    storeCode: str(o.storeCode),
    staffId: str(o.staffId),
    patientId: str(o.patientId),
    reference: str(o.reference),
    actionDateTime: str(o.actionDateTime),
    erxId: str(o.erxId),
    aprId: str(o.aprId),
    entityId: str(o.entityId),
    refId: str(o.refId),
    statusCode: num(o.statusCode),
    message: str(o.message),
    success: bool(o.success),
    status: str(o.status),
    downloaded: bool(o.downloaded),
    downloadedTime: str(o.downloadedTime),
    lastDownloadAttempt: str(o.lastDownloadAttempt),
    flaggedDownload: bool(o.flaggedDownload),
    flaggedDownloadTime: str(o.flaggedDownloadTime),
    claimSubmission: bool(o.claimSubmission),
    cancelled: bool(o.cancelled),
    cancelledTime: str(o.cancelledTime),
    approved: bool(o.approved),
    partially: bool(o.partially),
    canDispensed: bool(o.canDispensed),
    cancelledAttemptCount: num(o.cancelledAttemptCount),
    downloadAttemptCount: num(o.downloadAttemptCount),
    model: readAprModel(o.model),
  }
}

export const readAprRows = (v: unknown): WasfatyAprRow[] => list(v, readAprRow)

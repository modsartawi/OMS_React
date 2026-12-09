/**
 * The Wasfaty drug list (BackOffice spec 5005, ticket 5014's wire contract; oms 1069), read field by field.
 *
 * Doors (cookie session, `BackOfficeScreen[WasfatyItemMaster, 03]`):
 * - `GET WasfatyWeb/Drugs` — the WHOLE list (WPF `SELECT * FROM dbo.WasfatyItemView`), ordered drugId, itemNumber.
 * - `POST WasfatyWeb/Drugs/{drugId}/Block|Unblock|Review` (no body) — that drug's fresh rows after the action.
 *
 * ⚠️ The view joins ItemInfo on SfdaCode, so one drug may have SEVERAL rows: a row's key is `drugId` + `itemNumber`, and
 * an action answers every row of its drug.
 */

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {})
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** The refusals of the action doors (400, `errors[0].errorCode`), WPF's own messages server-side. */
export const WASFATY_DRUG_LIST_ERRORS = {
  /** "Item already blocked!" */
  alreadyBlocked: 'WDL-00001',
  /** "Item is not blocked!" */
  notBlocked: 'WDL-00002',
  /** "Item doesn't need review!" */
  noReviewNeeded: 'WDL-00003',
  /** "Drug {id} is not on the Wasfaty drug list." */
  unknownDrug: 'WDL-00004',
} as const

export type WasfatyDrugListErrorCode = (typeof WASFATY_DRUG_LIST_ERRORS)[keyof typeof WASFATY_DRUG_LIST_ERRORS]

export const isWasfatyDrugListErrorCode = (code: string | null): code is WasfatyDrugListErrorCode =>
  code !== null && (Object.values(WASFATY_DRUG_LIST_ERRORS) as string[]).includes(code)

export interface WasfatyDrugRow {
  drugId: number
  region: string
  genericCode: string
  tradeName: string
  genericName: string
  discontinueDate: string
  price: number | null
  granularUnit: number | null
  unitType: string
  company: string
  regOwner: string
  dosageForm: string
  roaCode: string
  routeOfAdmin: string
  packageType: string
  packageSize: string
  ingredients: string
  strength: string
  wasfatyDrugCode: string
  sfdaCode: string
  division: string
  /** Null: the view has no answer. */
  isDelivery: boolean | null
  maxRefill: string
  unitTypeId: number | null
  packageVolume: number | null
  dosageUnitId: number | null
  dosageUnit: string
  itemNumber: string
  description: string
  unitPrice: number | null
  blocked: boolean
  needReview: boolean
}

export function readWasfatyDrugRow(v: unknown): WasfatyDrugRow {
  const o = obj(v)
  return {
    drugId: num(o.drugId) ?? 0,
    region: str(o.region),
    genericCode: str(o.genericCode),
    tradeName: str(o.tradeName),
    genericName: str(o.genericName),
    discontinueDate: str(o.discontinueDate),
    price: num(o.price),
    granularUnit: num(o.granularUnit),
    unitType: str(o.unitType),
    company: str(o.company),
    regOwner: str(o.regOwner),
    dosageForm: str(o.dosageForm),
    roaCode: str(o.roaCode),
    routeOfAdmin: str(o.routeOfAdmin),
    packageType: str(o.packageType),
    packageSize: str(o.packageSize),
    ingredients: str(o.ingredients),
    strength: str(o.strength),
    wasfatyDrugCode: str(o.wasfatyDrugCode),
    sfdaCode: str(o.sfdaCode),
    division: str(o.division),
    isDelivery: typeof o.isDelivery === 'boolean' ? o.isDelivery : null,
    maxRefill: str(o.maxRefill),
    unitTypeId: num(o.unitTypeId),
    packageVolume: num(o.packageVolume),
    dosageUnitId: num(o.dosageUnitId),
    dosageUnit: str(o.dosageUnit),
    itemNumber: str(o.itemNumber),
    description: str(o.description),
    unitPrice: num(o.unitPrice),
    blocked: o.blocked === true,
    needReview: o.needReview === true,
  }
}

/** A list answer; a row without a drug id is dropped (the door never sends one). */
export const readWasfatyDrugRows = (v: unknown): WasfatyDrugRow[] =>
  (Array.isArray(v) ? v : []).map(readWasfatyDrugRow).filter((r) => r.drugId > 0)

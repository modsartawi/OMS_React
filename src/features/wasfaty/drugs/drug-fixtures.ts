/**
 * Test-only: `GET WasfatyWeb/Drugs` rows as BackOffice 5014's wire sends them. Drug 12 is on the list twice (the view
 * joins ItemInfo on SfdaCode, so one drug may have several items), not blocked and waiting for review; drug 13 is blocked
 * and reviewed. Not imported by app code.
 */
const row = (over: Record<string, unknown>) => ({
  drugId: 0,
  region: 'KSA',
  genericCode: 'G-0001',
  tradeName: '',
  genericName: '',
  discontinueDate: null,
  price: 12.5,
  granularUnit: 1,
  unitType: 'TAB',
  company: 'Pharma Co',
  regOwner: 'Pharma Co',
  dosageForm: 'Tablet',
  roaCode: 'PO',
  routeOfAdmin: 'Oral',
  packageType: 'Box',
  packageSize: '30',
  ingredients: 'Metformin',
  strength: '500 mg',
  wasfatyDrugCode: 'WD-1',
  sfdaCode: 'SFDA-1',
  division: null,
  isDelivery: true,
  maxRefill: '3',
  unitTypeId: 2,
  packageVolume: null,
  dosageUnitId: 4,
  dosageUnit: 'mg',
  itemNumber: '',
  description: null,
  unitPrice: 0.42,
  blocked: false,
  needReview: false,
  ...over,
})

export const DRUG_WIRE = [
  row({ drugId: 12, tradeName: 'Glucophage 500', genericName: 'Metformin', itemNumber: '100200', description: 'GLUCOPHAGE 500MG 30 TAB', needReview: true }),
  row({ drugId: 12, tradeName: 'Glucophage 500', genericName: 'Metformin', itemNumber: '100201', description: 'GLUCOPHAGE 500MG 50 TAB', needReview: true }),
  row({ drugId: 13, tradeName: 'Panadol', genericName: 'Paracetamol', genericCode: 'G-0002', itemNumber: '200300', description: 'PANADOL 500MG', blocked: true, sfdaCode: 'SFDA-2' }),
]

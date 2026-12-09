/** The case strip's URL state, what the case names, and its history readings (spec 5019, BackOffice 5025; oms 1071). */
import { describe, expect, it } from 'vitest'
import type {
  PickDocumentLineModel,
  PickDocumentUnitModel,
  PickSupportHoldUnit,
  PickSupportSerialHold,
  PickSupportSerialLife,
} from '@/core/models/pick-support'
import { oneDeliveryResolution, pickDocument, stuckDiagnosis } from '@/core/pick-support/__fixtures__/brief'
import { caseDocuments, caseFromParams, caseSerials, caseToParams, holdUnitFlag, serialLifeView } from './case-view'

const params = (qs: string) => new URLSearchParams(qs)

const unit = (over: Partial<PickDocumentUnitModel> = {}): PickDocumentUnitModel => ({
  pickIndex: 1,
  pickType: 'SCAN',
  channel: 'GS1',
  scannedText: '',
  barcode: '',
  gtin: '05712249113810',
  serialNumber: '1751899803373',
  batchLot: 'VS6RP61',
  expiryDate: '2027-06-30',
  overrideReason: '',
  pickedBy: '1139-ph01',
  approvedBy: '',
  pickedAt: '2026-12-01T10:00:00',
  device: '',
  ...over,
})

const line = (units: PickDocumentUnitModel[]): PickDocumentLineModel => ({
  lineNumber: 1,
  sourceLine: 1,
  itemNumber: '100200',
  description: 'RYBELSUS 7MG 30TAB',
  quantity: 1,
  uom: 'EA',
  shortQuantity: 0,
  shortReason: '',
  isPickable: true,
  coveredQuantity: 0,
  owedUnits: 1,
  coveredUnits: 0,
  required: 1,
  picked: 1,
  state: 'PICKED',
  units,
})

const hold = (over: Partial<PickSupportSerialHold> = {}): PickSupportSerialHold => ({
  serialNumber: '1751899803373',
  gtin: '05712249113810',
  documentNo: 'PD0005555',
  sourceType: 'OMS',
  sourceKey: '8006777365',
  storeCode: '1139',
  documentState: 'OPEN',
  consumedByTrx: '',
  deliveryNo: '8006777365',
  hold: 'LIVE_PICK',
  shapes: [],
  explanationEn: '',
  explanationAr: '',
  ...over,
})

describe('the case URL state', () => {
  it('Diagnosis is the default and writes nothing', () => {
    expect(caseFromParams(params(''))).toEqual({ case: 'diagnosis', doc: '', gtin: '', serial: '' })
    expect(caseToParams(caseFromParams(params(''))).toString()).toBe('')
  })

  it('each tab and its subject round-trip, trimmed', () => {
    const q = caseFromParams(params('case=serial&gtin=%2005712249113810&serial=1751899803373&doc=PD0001234'))
    expect(q).toEqual({ case: 'serial', doc: 'PD0001234', gtin: '05712249113810', serial: '1751899803373' })
    expect(caseFromParams(caseToParams(q))).toEqual(q)
    expect(caseFromParams(params('case=attempts&doc=PD1')).case).toBe('attempts')
    expect(caseFromParams(params('case=holds&doc=PD1')).case).toBe('holds')
  })

  it('an unknown tab reads as Diagnosis', () => {
    expect(caseFromParams(params('case=nonsense')).case).toBe('diagnosis')
  })
})

describe('what the case names', () => {
  it("documents: the diagnosis's, then the serial holds', then the approval picks' — each once, blanks dropped", () => {
    const diagnosis = { ...stuckDiagnosis(), documents: [pickDocument({ documentNo: 'PD0001234' }), pickDocument({ documentNo: 'PD0001235' })] }
    const resolution = {
      ...oneDeliveryResolution(),
      serials: [hold({ documentNo: 'PD0001235' }), hold({ documentNo: 'PD0005555' }), hold({ documentNo: ' ' })],
    }
    expect(caseDocuments(resolution, diagnosis)).toEqual(['PD0001234', 'PD0001235', 'PD0005555'])
    expect(caseDocuments(undefined, undefined)).toEqual([])
  })

  it('serials: every GTIN + serial the case shows, each once — never a withheld or a blank one', () => {
    const diagnosis = {
      ...stuckDiagnosis(),
      documents: [
        pickDocument({
          lines: [
            line([
              unit(),
              unit({ pickIndex: 2, serialNumber: '', serialWithheld: true }),
              unit({ pickIndex: 3, serialNumber: '' }),
              unit({ pickIndex: 4, serialNumber: 'SN-OTHER', batchLot: 'VS6RP60' }),
            ]),
          ],
        }),
      ],
    }
    const resolution = { ...oneDeliveryResolution(), serials: [hold(), hold({ serialNumber: '', serialWithheld: true })] }
    expect(caseSerials(resolution, diagnosis)).toEqual([
      { gtin: '05712249113810', serial: '1751899803373' },
      { gtin: '05712249113810', serial: 'SN-OTHER' },
    ])
  })
})

const life = (over: Partial<PickSupportSerialLife> = {}): PickSupportSerialLife => ({
  gtin: '05712249113810',
  serialNumber: '1751899803373',
  serialWithheld: false,
  matched: true,
  messageEn: null,
  messageAr: null,
  lots: ['VS6RP61', 'VS6RP60'],
  lotConflict: true,
  documents: [],
  sales: [],
  netBalance: 1,
  newPosNet: 1,
  newPosUnavailable: false,
  ...over,
})

describe('serialLifeView', () => {
  it('withheld draws nothing, whatever else came', () => {
    expect(serialLifeView(life({ serialWithheld: true, serialNumber: '' }))).toEqual({ kind: 'withheld' })
  })

  it("no match is the server's sentence", () => {
    expect(serialLifeView(life({ matched: false, messageEn: 'Nothing names it.', messageAr: 'لا شيء.' }))).toEqual({
      kind: 'noMatch',
      messageEn: 'Nothing names it.',
      messageAr: 'لا شيء.',
    })
  })

  it('two lots stand out, and a net of one pack or more reads as gone', () => {
    const v = serialLifeView(life())
    expect(v.kind).toBe('life')
    if (v.kind === 'life') {
      expect(v.lotConflict).toBe(true)
      expect(v.gone).toBe(true)
    }
    const back = serialLifeView(life({ netBalance: 0, lotConflict: false, lots: ['VS6RP61'] }))
    if (back.kind === 'life') expect([back.gone, back.lotConflict]).toEqual([false, false])
  })

  it('a share of a pack is not gone', () => {
    const v = serialLifeView(life({ netBalance: 0.5 }))
    if (v.kind === 'life') expect(v.gone).toBe(false)
  })
})

const holdUnit = (over: Partial<PickSupportHoldUnit> = {}): PickSupportHoldUnit => ({
  lineNumber: 1,
  pickIndex: 1,
  itemNumber: '100200',
  gtin: '05712249113810',
  serialNumber: '1751899803373',
  batchLot: 'VS6RP61',
  onDocument: true,
  held: 1,
  rows: [],
  ...over,
})

describe('holdUnitFlag', () => {
  it('a unit still held but no longer on the document is stale — the stuck sign', () => {
    expect(holdUnitFlag(holdUnit({ onDocument: false, held: 1 }))).toBe('stale')
  })

  it('held on the document is held; nothing held is free', () => {
    expect(holdUnitFlag(holdUnit())).toBe('held')
    expect(holdUnitFlag(holdUnit({ held: 0 }))).toBe('free')
    expect(holdUnitFlag(holdUnit({ held: 0, onDocument: false }))).toBe('free')
  })
})

/**
 * Ticket 4569 (BackOffice spec 4563) — a case's four sections, as the page draws them from 4568's case answer:
 * sent vs dispensed (a line that differs from what Bupa sent is highlighted), the guard findings (an empty list says so,
 * and why), the money (stored beside priced, a difference marked) and the documents (each opening its own page).
 */
import { describe, expect, it } from 'vitest'
import type {
  CareConnectCaseDocument,
  CareConnectCaseGuards,
  CareConnectCaseLine,
  CareConnectCaseMoney,
  CareConnectGuardFinding,
} from '@/core/models/care-connect-support'
import { documentRows, guardSection, lineRows, moneySection, refusalText } from './sections'

const line = (over: Partial<CareConnectCaseLine> = {}): CareConnectCaseLine => ({
  lineNumber: 1,
  voided: false,
  outcome: 'unchanged',
  unresolvedReason: '',
  sentMaterialNumber: '100200',
  sentSfdaCode: '0423-118',
  sentText: 'Rosuvastatin 10 mg',
  sentQuantity: 1,
  sentUom: 'PAC',
  dispensedMaterialNumber: '100200',
  dispensedNameEn: 'Rosuvastatin 10 mg 30 tabs',
  dispensedNameAr: 'روسوفاستاتين ١٠ ملغ',
  dispensedQuantity: 1,
  dispensedUom: 'PAC',
  ourSfdaCode: '0423-118',
  ...over,
})

describe('sent vs dispensed', () => {
  const LINES = [
    line({ lineNumber: 3, outcome: 'quantityOnly', sentMaterialNumber: '300400', dispensedMaterialNumber: '300400', sentQuantity: 4, dispensedQuantity: 8 }),
    line({ lineNumber: 1 }),
    line({ lineNumber: 2, outcome: 'unresolved', unresolvedReason: 'NO_COVERED_PACK', dispensedMaterialNumber: '', dispensedNameEn: '', dispensedNameAr: '', dispensedQuantity: 0, ourSfdaCode: '' }),
    line({ lineNumber: 4, outcome: 'swapped', dispensedMaterialNumber: '100201' }),
    line({ lineNumber: 5, voided: true, outcome: 'voided' }),
  ]

  it('in line order', () => {
    expect(lineRows(LINES, 'en').map((r) => r.lineNumber)).toEqual([1, 2, 3, 4, 5])
  })

  it('a line as Bupa sent it is not highlighted; every line that differs is', () => {
    expect(lineRows(LINES, 'en').map((r) => [r.lineNumber, r.differs])).toEqual([
      [1, false],
      [2, true],
      [3, true],
      [4, true],
      [5, true],
    ])
  })

  it('the cell that differs is marked: the quantity on a quantity change, the item on a swap', () => {
    const rows = Object.fromEntries(lineRows(LINES, 'en').map((r) => [r.lineNumber, r]))
    expect([rows[3].quantityDiffers, rows[3].itemDiffers]).toEqual([true, false])
    expect([rows[4].quantityDiffers, rows[4].itemDiffers]).toEqual([false, true])
    expect([rows[1].quantityDiffers, rows[1].itemDiffers]).toEqual([false, false])
  })

  it('a line holding no item, or voided, dispenses nothing', () => {
    const rows = Object.fromEntries(lineRows(LINES, 'en').map((r) => [r.lineNumber, r]))
    expect(rows[2].dispensed).toBeNull()
    expect(rows[5].dispensed).toBeNull()
    expect(rows[1].dispensed).toEqual({ material: '100200', name: 'Rosuvastatin 10 mg 30 tabs', quantity: 1, uom: 'PAC' })
  })

  it('the dispensed name in the page’s language, the other when it is blank', () => {
    expect(lineRows([line()], 'ar')[0].dispensed?.name).toBe('روسوفاستاتين ١٠ ملغ')
    expect(lineRows([line({ dispensedNameAr: '' })], 'ar')[0].dispensed?.name).toBe('Rosuvastatin 10 mg 30 tabs')
  })

  it('an outcome the page does not know still differs: only `unchanged` reads as sent', () => {
    expect(lineRows([line({ outcome: 'somethingNew' })], 'en')[0].differs).toBe(true)
  })
})

const finding = (over: Partial<CareConnectGuardFinding> = {}): CareConnectGuardFinding => ({
  lineNumber: 2,
  lineLive: true,
  severity: 'REFUSE',
  ruleId: 'BRE-REFILL-07',
  heading: 'REFUSE · BRE-REFILL-07',
  en: 'Same E-class refilled within 21 days',
  ar: 'إعادة صرف نفس الفئة خلال ٢١ يومًا',
  exceptionId: '',
  decision: null,
  blocksInvoicing: true,
  ...over,
})
const guards = (over: Partial<CareConnectCaseGuards> = {}): CareConnectCaseGuards => ({
  state: 'actionNeeded',
  checkedAt: '2026-11-28T09:20:00',
  failure: '',
  blocksInvoicing: true,
  findings: [],
  unavailable: null,
  ...over,
})

describe('guard findings', () => {
  it('an empty findings list says so: checked, and nothing fired', () => {
    expect(guardSection(guards({ state: 'actionNeeded', blocksInvoicing: false }), 'en')).toEqual({ kind: 'empty', why: 'noFindings', blocksInvoicing: false })
  })

  it('an order never checked says that, not "no findings"', () => {
    expect(guardSection(guards({ state: 'none', checkedAt: null, blocksInvoicing: false }), 'en')).toMatchObject({ kind: 'empty', why: 'notChecked' })
    expect(guardSection(guards({ state: 'unchecked', blocksInvoicing: false }), 'en')).toMatchObject({ kind: 'empty', why: 'notChecked' })
  })

  it('state `none` with a check time is a check that found nothing, not "not checked" (code review)', () => {
    expect(guardSection(guards({ state: 'none', checkedAt: '2026-11-28T09:20:00', blocksInvoicing: false }), 'en')).toEqual({ kind: 'empty', why: 'noFindings', blocksInvoicing: false })
  })

  it('findings that could not be read: unknown, never clear, and blocksInvoicing is not trusted', () => {
    const unavailable = { code: 'GUARDS_READ_FAILED', english: 'The guard findings could not be read: timeout', arabic: 'تعذرت قراءة نتائج الضوابط: timeout' }
    expect(guardSection(guards({ state: 'none', checkedAt: null, blocksInvoicing: false, unavailable }), 'en')).toEqual({ kind: 'unknown', refusal: unavailable, blocksInvoicing: false })
    expect(guardSection(guards({ blocksInvoicing: true, findings: [finding()], unavailable }), 'ar')).toEqual({ kind: 'unknown', refusal: unavailable, blocksInvoicing: false })
  })

  it('a check still waiting for its answer says so, and that it holds invoicing', () => {
    expect(guardSection(guards({ state: 'pending', blocksInvoicing: true }), 'en')).toEqual({ kind: 'empty', why: 'pending', blocksInvoicing: true })
  })

  it('findings: the blocking REFUSE first, each in the page’s language with its severity tone', () => {
    const section = guardSection(
      guards({
        findings: [
          finding({ lineNumber: 3, severity: 'WARN', ruleId: 'BRE-QTY-02', heading: 'WARN · BRE-QTY-02', en: 'Quantity above sent', ar: 'الكمية أكثر من المرسل', blocksInvoicing: false }),
          finding(),
        ],
      }),
      'ar',
    )
    expect(section.kind).toBe('findings')
    if (section.kind !== 'findings') return
    expect(section.rows.map((r) => [r.severity, r.ruleId, r.text, r.tone, r.blocksInvoicing])).toEqual([
      ['REFUSE', 'BRE-REFILL-07', 'إعادة صرف نفس الفئة خلال ٢١ يومًا', 'bad', true],
      ['WARN', 'BRE-QTY-02', 'الكمية أكثر من المرسل', 'warn', false],
    ])
    expect(section.blocksInvoicing).toBe(true)
  })

  it('a finding’s text falls back to English when its Arabic is blank', () => {
    const section = guardSection(guards({ findings: [finding({ ar: '' })] }), 'ar')
    expect(section.kind === 'findings' && section.rows[0].text).toBe('Same E-class refilled within 21 days')
  })
})

const figures = (gross: number | null, patient: number | null) => ({
  gross,
  deductibleBase: null,
  deductible: 30,
  patientShare: patient,
  insurerShare: gross === null || patient === null ? null : gross - patient,
})
const money = (over: Partial<CareConnectCaseMoney> = {}): CareConnectCaseMoney => ({
  available: true,
  unavailable: null,
  moneySource: 'ENGINE',
  stored: figures(412.6, 34.5),
  priced: figures(412.6, 34.5),
  engineRefusal: null,
  headerConditions: [],
  lines: [],
  ...over,
})

describe('money', () => {
  it('stored beside priced, in the five figures’ order, agreeing', () => {
    const section = moneySection(money())
    expect(section.kind).toBe('figures')
    if (section.kind !== 'figures') return
    expect(section.rows.map((r) => r.key)).toEqual(['gross', 'deductibleBase', 'deductible', 'patientShare', 'insurerShare'])
    expect(section.rows.some((r) => r.differs)).toBe(false)
    expect(section.agrees).toBe(true)
  })

  it('a figure the engine prices differently is marked, and the section does not agree', () => {
    const section = moneySection(money({ priced: figures(412.6, 40) }))
    if (section.kind !== 'figures') throw new Error('figures expected')
    expect(section.rows.filter((r) => r.differs).map((r) => r.key)).toEqual(['patientShare', 'insurerShare'])
    expect(section.agrees).toBe(false)
  })

  it('a figure not known on one side is no difference, and is marked not compared', () => {
    const section = moneySection(money({ stored: { ...figures(412.6, 34.5), deductibleBase: 391.97 } }))
    if (section.kind !== 'figures') throw new Error('figures expected')
    expect(section.rows.map((r) => [r.key, r.compared, r.differs])).toEqual([
      ['gross', true, false],
      ['deductibleBase', false, false],
      ['deductible', true, false],
      ['patientShare', true, false],
      ['insurerShare', true, false],
    ])
    expect(section.agrees).toBe(true)
  })

  it('agrees only over figures known on both sides: none compared is no agreement (code review)', () => {
    const blank = { gross: null, deductibleBase: null, deductible: null, patientShare: null, insurerShare: null }
    const section = moneySection(money({ stored: figures(412.6, 34.5), priced: blank }))
    if (section.kind !== 'figures') throw new Error('figures expected')
    expect(section.rows.every((r) => !r.compared)).toBe(true)
    expect(section.agrees).toBe(false)
  })

  it('an engine refusal: the stored figures only, and no claim that they agree', () => {
    const section = moneySection(money({ priced: null, engineRefusal: { code: 'ENGINE_REFUSED', english: 'Refused', arabic: 'مرفوض' } }))
    if (section.kind !== 'figures') throw new Error('figures expected')
    expect(section.rows.every((r) => r.priced === null && !r.differs)).toBe(true)
    expect(section.agrees).toBe(false)
    expect(section.engineRefusal?.code).toBe('ENGINE_REFUSED')
  })

  it('the money could not be read: the refusal, and no figures', () => {
    const refusal = { code: 'INSURANCE_READ_FAILED', english: 'Could not be read', arabic: 'تعذرت القراءة' }
    expect(moneySection(money({ available: false, unavailable: refusal }))).toEqual({ kind: 'unavailable', refusal })
  })

  it('a refusal in the page’s language, English when its Arabic is blank', () => {
    expect(refusalText({ code: 'X', english: 'No', arabic: 'لا' }, 'ar')).toBe('لا')
    expect(refusalText({ code: 'X', english: 'No', arabic: '' }, 'ar')).toBe('No')
    expect(refusalText({ code: 'X', english: 'No', arabic: 'لا' }, 'en')).toBe('No')
  })
})

const doc = (over: Partial<CareConnectCaseDocument>): CareConnectCaseDocument => ({
  no: '1006358459',
  category: 'O',
  kind: 'ORDER',
  parentNo: null,
  documentType: 'BUPA',
  documentTypeDescription: 'Bupa',
  status: 'A',
  statusDescription: 'Open',
  storeCode: 'P077',
  entryTime: '2026-11-28T09:14:00',
  pageKind: 'document',
  tillInvoiceNo: null,
  ...over,
})

describe('documents', () => {
  it('in the order they were made, each opening its own page or none', () => {
    const rows = documentRows([
      doc({ no: '9000111', category: 'B', kind: 'INVOICE', entryTime: '2026-11-29T10:00:00', pageKind: null, tillInvoiceNo: 'P077-0402-33190' }),
      doc({}),
      doc({ no: '8000123', category: 'D', kind: 'DELIVERY', entryTime: '2026-11-28T11:00:00', pageKind: 'delivery' }),
    ])
    expect(rows.map((r) => [r.no, r.kind, r.href])).toEqual([
      ['1006358459', 'ORDER', '/oms/document/1006358459'],
      ['8000123', 'DELIVERY', '/oms/delivery/8000123'],
      ['9000111', 'INVOICE', null],
    ])
    expect(rows[2].tillInvoiceNo).toBe('P077-0402-33190')
  })

  it('a kind the page does not know reads as OTHER', () => {
    expect(documentRows([doc({ kind: 'MEMO' })])[0].kind).toBe('OTHER')
  })
})

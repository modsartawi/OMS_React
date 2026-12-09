/**
 * Swap serial's paste and fields (spec 5019, oms 1076 over BackOffice 5024): read as the till's GS1 reader reads them, so
 * a box the server would refuse never leaves the dialog, and a paste that kept its GS is sent as pasted.
 */
import { describe, expect, it } from 'vitest'
import { GS, readSwapFields, readSwapPaste, showSeparators } from './swap-paste'

const GTIN = '05712249113810'
const NOW = new Date(2026, 11, 9, 10, 0, 0)
const UNIT = { unitGtin: GTIN, now: NOW }
// The 1082 incident's pack, as the till's scanner hands it over: serial, GS, expiry, lot.
const SCAN = `01${GTIN}211751899803373${GS}17270630` + '10VS6RP61'

describe('readSwapPaste', () => {
  it('reads the incident DataMatrix and sends it verbatim, the GS kept', () => {
    const r = readSwapPaste(SCAN, UNIT)
    expect(r).toMatchObject({ kind: 'ok', box: { gtin: GTIN, serialNumber: '1751899803373', batchLot: 'VS6RP61', expiry: '270630' }, warnings: [] })
    if (r.kind !== 'ok') throw new Error('not ok')
    expect(r.send).toEqual({ scannedText: SCAN, gtin: '', batchLot: '', serialNumber: '', expiryDate: '' })
    expect(r.send.scannedText).toContain('\u001d')
  })

  it('takes the order lot-first too, and a leading FNC1, a symbology prefix and outer spaces are dropped', () => {
    const lotFirst = `01${GTIN}17270630` + `10VS6RP61${GS}211751899803373`
    expect(readSwapPaste(`  ]d2${GS}${lotFirst} \n`, UNIT)).toMatchObject({ kind: 'ok', send: { scannedText: lotFirst } })
  })

  it("accepts '#' as the separator, as the till does, and a <GS> spelled out by a decoder becomes the real GS", () => {
    expect(readSwapPaste(SCAN.replace(GS, '#'), UNIT)).toMatchObject({ kind: 'ok', box: { serialNumber: '1751899803373' } })
    expect(readSwapPaste(SCAN.replace(GS, '<GS>'), UNIT)).toMatchObject({ kind: 'ok', send: { scannedText: SCAN } })
  })

  it('refuses a paste that lost its separator: the serial swallowed the expiry and the lot', () => {
    const r = readSwapPaste(SCAN.replace(GS, ''), UNIT)
    expect(r.kind).toBe('invalid')
    if (r.kind !== 'invalid') throw new Error('valid')
    expect(r.problems).toContain('separatorLost')
  })

  it('reads a human-readable (01)…(21)… text and sends it as the four fields', () => {
    const r = readSwapPaste(`(01)${GTIN}(17)270630(10)VS6RP61(21)1751899803373`, UNIT)
    expect(r).toMatchObject({
      kind: 'ok',
      send: { scannedText: '', gtin: GTIN, batchLot: 'VS6RP61', serialNumber: '1751899803373', expiryDate: '270630' },
    })
  })

  it('refuses a GTIN whose check digit is wrong, as the till does', () => {
    const r = readSwapPaste(SCAN.replace(GTIN, '05712249113811'), { ...UNIT, unitGtin: '' })
    expect(r).toMatchObject({ kind: 'invalid' })
    if (r.kind === 'invalid') expect(r.problems).toEqual(['gtinCheck'])
  })

  it('refuses a lot-level code (no serial), an expiry under 30 days, a bad character and an unknown AI', () => {
    expect(readSwapPaste(`01${GTIN}17270630` + '10VS6RP61', UNIT)).toMatchObject({ kind: 'invalid', problems: ['noSerial'] })
    expect(readSwapPaste(SCAN.replace('270630', '261231'), UNIT)).toMatchObject({ kind: 'invalid', problems: ['expired'] })
    expect(readSwapPaste(SCAN.replace('VS6RP61', 'VS6+RP61'), UNIT)).toMatchObject({ kind: 'invalid', problems: ['charset'] })
    expect(readSwapPaste(`${SCAN}${GS}99ABC`, UNIT)).toMatchObject({ kind: 'invalid', problems: ['unknownAi'] })
    expect(readSwapPaste('hello there, this is not a code', UNIT)).toMatchObject({ kind: 'invalid', problems: ['notGs1'] })
  })

  it('reads a day of 00 as the month end, as the till does', () => {
    expect(readSwapPaste(SCAN.replace('270630', '270600'), UNIT)).toMatchObject({ kind: 'ok' })
    expect(readSwapPaste(SCAN.replace('270630', '271300'), UNIT)).toMatchObject({ kind: 'invalid', problems: ['badExpiry'] })
  })

  it("warns, never refuses, when the box's GTIN is not the unit's: the server decides the article", () => {
    const other = '05712249113827'
    const r = readSwapPaste(SCAN.replace(GTIN, other), UNIT)
    expect(r).toMatchObject({ kind: 'ok', warnings: ['otherGtin'] })
  })

  it('an empty paste is nothing yet', () => {
    expect(readSwapPaste('  ', UNIT)).toEqual({ kind: 'empty' })
  })
})

describe('readSwapFields', () => {
  const fields = { gtin: GTIN, batchLot: 'VS6RP61', serialNumber: '1751899803373', expiryDate: '2027-06-30' }

  it('sends the four fields, trimmed; the expiry as yyMMdd or yyyy-MM-dd', () => {
    expect(readSwapFields({ ...fields, serialNumber: ' 1751899803373 ' }, UNIT)).toMatchObject({
      kind: 'ok',
      send: { scannedText: '', gtin: GTIN, batchLot: 'VS6RP61', serialNumber: '1751899803373', expiryDate: '2027-06-30' },
    })
    expect(readSwapFields({ ...fields, expiryDate: '270630' }, UNIT)).toMatchObject({ kind: 'ok', box: { expiry: '270630' } })
  })

  it('pads a GTIN-13 to 14 as the server does, and checks its digit', () => {
    expect(readSwapFields({ ...fields, gtin: '5712249113810' }, UNIT)).toMatchObject({ kind: 'ok', warnings: [] })
    expect(readSwapFields({ ...fields, gtin: '5712249113811' }, UNIT)).toMatchObject({ kind: 'invalid', problems: ['gtinCheck'] })
    expect(readSwapFields({ ...fields, gtin: '57122' }, UNIT)).toMatchObject({ kind: 'invalid', problems: ['gtinDigits'] })
  })

  it('names every missing field, and a malformed expiry', () => {
    const r = readSwapFields({ gtin: GTIN, batchLot: '', serialNumber: '', expiryDate: '30/06/2027' }, UNIT)
    expect(r).toMatchObject({ kind: 'invalid' })
    if (r.kind === 'invalid') expect([...r.problems].sort()).toEqual(['badExpiry', 'noLot', 'noSerial'])
  })

  it('caps a lot or serial at 20 characters', () => {
    expect(readSwapFields({ ...fields, serialNumber: 'S'.repeat(21) }, UNIT)).toMatchObject({ kind: 'invalid', problems: ['tooLong'] })
  })

  it('all blank is nothing yet', () => {
    expect(readSwapFields({ gtin: ' ', batchLot: '', serialNumber: '', expiryDate: '' }, UNIT)).toEqual({ kind: 'empty' })
  })
})

describe('showSeparators', () => {
  it('draws each GS as a visible mark, so the agent sees it was kept', () => {
    expect(showSeparators(`21SN${GS}17270630`)).toBe('21SN⟨GS⟩17270630')
  })
})

/**
 * The serial-conflict waiver's paste (spec 5019, BackOffice 5023; oms 1079). The server reads the box with the till's own
 * reader and refuses `PICK-00246` unless it carries the unit's GTIN and serial; this reading keeps a box it would certainly
 * refuse from leaving the dialog, and decides the `scannedText` sent.
 */
import { describe, expect, it } from 'vitest'
import { GS } from './swap-paste'
import { readWaiverPaste } from './waiver-paste'

const unit = { gtin: '05712249113810', serialNumber: '1751899803373' }
const now = new Date(2026, 11, 10, 9, 0)
// The 1082 incident's box: the same GTIN + serial as the unit, another lot.
const box = `0105712249113810172706301${'0'}VS6RP60${GS}211751899803373`

describe('readWaiverPaste', () => {
  it('a raw scan carrying the unit\'s GTIN and serial is sent verbatim, the GS kept, its lot read', () => {
    const r = readWaiverPaste(box, unit, now)
    expect(r).toMatchObject({ kind: 'ok', scannedText: box, box: { gtin: unit.gtin, serialNumber: unit.serialNumber, batchLot: 'VS6RP60' } })
    expect(r.kind === 'ok' && r.scannedText.includes('\u001d')).toBe(true)
  })

  it('blank is empty', () => {
    expect(readWaiverPaste('   ', unit, now)).toEqual({ kind: 'empty' })
  })

  it('a box naming another serial or another GTIN is refused before sending', () => {
    expect(readWaiverPaste(box.replace('1751899803373', '1751899803374'), unit, now)).toMatchObject({ kind: 'invalid', problems: ['otherSerial'] })
    expect(readWaiverPaste(box.replace('05712249113810', '05712249113827'), unit, now)).toMatchObject({ kind: 'invalid', problems: ['otherGtin'] })
  })

  it('a withheld serial cannot be compared here: the GTIN is checked, the server checks the serial', () => {
    expect(readWaiverPaste(box, { gtin: unit.gtin, serialNumber: '', serialWithheld: true }, now)).toMatchObject({ kind: 'ok' })
  })

  it('the box that left is waived whatever its expiry: an expired or near-expiry box is not refused', () => {
    const expired = box.replace('17270630', '17251231')
    expect(readWaiverPaste(expired, unit, now)).toMatchObject({ kind: 'ok', scannedText: expired })
  })

  it('a paste that lost its separators is refused (the serial would be swallowed)', () => {
    expect(readWaiverPaste(box.replace(GS, ''), unit, now)).toMatchObject({ kind: 'invalid', problems: ['separatorLost'] })
  })

  it('a box with only GTIN and serial is waived even when its serial reads like a lot or an expiry (review)', () => {
    // The unit's own serial starts `17` + six digits; another carries `10`. Neither swallowed an AI: there is none after it.
    const gtinSerial = '0105712249113810211751899803373'
    expect(readWaiverPaste(gtinSerial, unit, now)).toMatchObject({ kind: 'ok', scannedText: gtinSerial })
    const tens = { gtin: unit.gtin, serialNumber: '5101789012' }
    expect(readWaiverPaste('0105712249113810215101789012', tens, now)).toMatchObject({ kind: 'ok' })
  })

  it('a lost separator that swallowed the serial is still refused', () => {
    expect(readWaiverPaste(`0105712249113810101VS6RP6021${unit.serialNumber}`, unit, now)).toMatchObject({ kind: 'invalid', problems: ['separatorLost'] })
  })

  it('a human-readable (01)… text is sent as the element string it spells, the GS after the lot', () => {
    const r = readWaiverPaste('(01)05712249113810(17)270630(10)VS6RP60(21)1751899803373', unit, now)
    expect(r).toMatchObject({ kind: 'ok', scannedText: `0105712249113810172706301${'0'}VS6RP60${GS}211751899803373` })
  })

  it('not a GS1 code is refused', () => {
    expect(readWaiverPaste('hello world, not a box', unit, now)).toMatchObject({ kind: 'invalid', problems: ['notGs1'] })
  })

  it('a code without a serial is refused', () => {
    expect(readWaiverPaste(`0105712249113810172706301${'0'}VS6RP60`, unit, now)).toMatchObject({ kind: 'invalid', problems: ['noSerial'] })
  })
})

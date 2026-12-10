// The serial-conflict waiver's paste (spec 5019, oms 1079 over BackOffice 5023). Pure: no React, no `t`.
//
// A waiver names the box that LEFT: the pasted DataMatrix must carry the unit's own GTIN and serial (its lot may differ —
// that is the duplicate's mark, and it is recorded). The server reads the text with the till's reader and refuses
// `PICK-00246` otherwise; this reading only keeps a box it would certainly refuse from leaving the dialog.
//
// What is sent is ALWAYS `scannedText` (the door takes no fields):
// - a raw scan that kept its separators — verbatim, the GS U+001D kept (oms 1076's ruling);
// - a human-readable `(01)…(21)…` text — the element string it spells, a GS after the lot;
// - a paste that lost its separators is refused here (`separatorLost`).
// Unlike a swap, the box is not new stock: its expiry and a missing lot are not reasons to refuse.

import { GS, cleanPaste, readSwapPaste, type SwapBox, type SwapProblem } from './swap-paste'

export type WaiverProblem = SwapProblem | 'otherGtin' | 'otherSerial'

export type WaiverReading =
  | { kind: 'empty' }
  | { kind: 'ok'; box: SwapBox; scannedText: string }
  | { kind: 'invalid'; box: Partial<SwapBox>; problems: WaiverProblem[] }

export interface WaiverUnit {
  gtin: string
  serialNumber: string
  /** The serial is withheld from this session: only the GTIN is compared here, the server compares the serial. */
  serialWithheld?: boolean
}

/** The swap reader's refusals that do not concern a box already sold and gone. */
const NOT_THE_WAIVERS: readonly SwapProblem[] = ['expired', 'noLot', 'noExpiry', 'badExpiry']

export function readWaiverPaste(pasted: string, unit: WaiverUnit, now: Date): WaiverReading {
  const text = cleanPaste(pasted)
  if (text === '') return { kind: 'empty' }
  const read = readSwapPaste(pasted, { unitGtin: '', now, lotAndExpiryOptional: true })
  if (read.kind === 'empty') return read
  const box: Partial<SwapBox> = read.box
  if (read.kind === 'invalid') {
    const problems = read.problems.filter((p) => !NOT_THE_WAIVERS.includes(p))
    if (problems.length > 0) return { kind: 'invalid', box, problems }
  }
  const full: SwapBox = { gtin: box.gtin ?? '', serialNumber: box.serialNumber ?? '', batchLot: box.batchLot ?? '', expiry: box.expiry ?? '' }

  const problems: WaiverProblem[] = []
  const unitGtin = unit.gtin.trim()
  if (/^\d{8,14}$/.test(unitGtin) && unitGtin.padStart(14, '0') !== full.gtin) problems.push('otherGtin')
  const unitSerial = unit.serialNumber.trim()
  if (!unit.serialWithheld && unitSerial !== '' && unitSerial.toUpperCase() !== full.serialNumber.toUpperCase()) problems.push('otherSerial')
  if (problems.length > 0) return { kind: 'invalid', box: full, problems }

  return { kind: 'ok', box: full, scannedText: text.startsWith('(') ? elementString(full) : text }
}

/** The element string a read box spells: fixed fields first, the lot ended by a GS, the serial last. */
function elementString(box: SwapBox): string {
  return `01${box.gtin}` + (box.expiry ? `17${box.expiry}` : '') + (box.batchLot ? `10${box.batchLot}${GS}` : '') + `21${box.serialNumber}`
}

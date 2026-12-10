// Swap serial's input, read as the till's GS1 reader reads it (spec 5019, oms 1076 over BackOffice 5024; the reader is
// `Sartawi.Retail.Data/Modules/Gs1/Gs1Parser.cs`). Pure: no React, no `t`.
//
// The server is the authority: it reads the box again with the till's own reader and refuses what the till would. This
// module only keeps a box the server would certainly refuse from leaving the dialog, says why in the UI's words, and
// decides what is sent:
// - a raw scan that kept its separators is sent VERBATIM as `scannedText`, the GS U+001D kept (the ruling: a browser
//   paste may lose it; when it did, the lot or serial swallowed the rest, and the paste is refused here as
//   `separatorLost` — enter the fields instead);
// - a human-readable `(01)…(21)…` text, and the explicit fields, are sent as the four fields, which the server composes
//   into the GS1 string itself.

import type { PickSupportSwapSerialRequest } from '@/core/models/pick-support'

/** The GS1 FNC1 separator, ASCII Group Separator. */
export const GS = '\u001d'
/** The till reader's fallback separator. */
const HASH = '#'

/** The till reader's AIs: fixed length (01, 17, 11) and variable up to 20 (10, 21). */
const FIXED: Record<string, number> = { '01': 14, '17': 6, '11': 6 }
const VARIABLE = ['10', '21']
const VARIABLE_MAX = 20
/** Letters, digits and `- . / _` (`Gs1Parser.SerialBatchCharset`), ASCII only. */
const CHARSET = /^[a-zA-Z0-9._/-]+$/
/** The till refuses a box expiring in under 30 days. */
const EXPIRY_FLOOR_DAYS = 30

export type SwapProblem =
  | 'notGs1'
  | 'unknownAi'
  | 'separatorLost'
  | 'gtinCheck'
  | 'gtinDigits'
  | 'noGtin'
  | 'noSerial'
  | 'noLot'
  | 'noExpiry'
  | 'badExpiry'
  | 'expired'
  | 'charset'
  | 'tooLong'

export type SwapWarning = 'otherGtin'

/** The box as read. `expiry` is `yyMMdd`. */
export interface SwapBox {
  gtin: string
  serialNumber: string
  batchLot: string
  expiry: string
}

/** The body less the reason and the reference. */
export type SwapSend = Omit<PickSupportSwapSerialRequest, 'reason' | 'complaintRef'>

export type SwapReading =
  | { kind: 'empty' }
  | { kind: 'ok'; box: SwapBox; send: SwapSend; warnings: SwapWarning[] }
  | { kind: 'invalid'; box: Partial<SwapBox>; problems: SwapProblem[] }

export interface SwapContext {
  /** The unit's own GTIN, for the "not this unit's GTIN" warning; blank skips it. */
  unitGtin: string
  /** Local now (the till measures the expiry floor against it). */
  now: Date
  /**
   * The lot and the expiry may be missing (the waiver's box, oms 1079): a serial that merely contains `10` or `17yyMMdd`
   * is then not read as having swallowed them. Only a swallowed serial is a lost separator.
   */
  lotAndExpiryOptional?: boolean
}

const NO_FIELDS = { gtin: '', batchLot: '', serialNumber: '', expiryDate: '' }

/** A pasted scan → what is sent. */
export function readSwapPaste(pasted: string, ctx: SwapContext): SwapReading {
  const text = cleanPaste(pasted)
  if (text === '') return { kind: 'empty' }

  if (text.startsWith('(')) {
    const read = readHumanReadable(text)
    if (!read) return { kind: 'invalid', box: {}, problems: ['notGs1'] }
    return check(read, ctx, (box) => ({ scannedText: '', ...fieldsOf(box) }))
  }

  const parsed = parseElementString(text)
  // Without a separator the first lot or serial runs to the end and swallows what followed it: the swallowed text
  // carries an AI the box is missing (an expiry `17yyMMdd`, a lot `10`, a serial `21`). A lot-level code that simply has
  // no serial swallows nothing, and stays `noSerial`.
  if (!text.includes(GS) && !text.includes(HASH) && lostSeparator(parsed.data, parsed.swallowed, ctx.lotAndExpiryOptional === true))
    return { kind: 'invalid', box: parsed.data, problems: ['separatorLost'] }
  if (parsed.problem) return { kind: 'invalid', box: parsed.data, problems: [parsed.problem] }
  return check(parsed.data, ctx, () => ({ scannedText: text, ...NO_FIELDS }))
}

/** The four explicit fields → what is sent (the server composes the GS1 string). */
export function readSwapFields(
  fields: { gtin: string; batchLot: string; serialNumber: string; expiryDate: string },
  ctx: SwapContext,
): SwapReading {
  const gtin = fields.gtin.trim()
  const batchLot = fields.batchLot.trim()
  const serialNumber = fields.serialNumber.trim()
  const expiryDate = fields.expiryDate.trim()
  if (gtin + batchLot + serialNumber + expiryDate === '') return { kind: 'empty' }

  const problems: SwapProblem[] = []
  let gtin14 = gtin
  if (gtin !== '') {
    if (!/^[0-9]{8,14}$/.test(gtin)) problems.push('gtinDigits')
    else gtin14 = gtin.padStart(14, '0')
  }
  let expiry = ''
  if (/^[0-9]{6}$/.test(expiryDate)) expiry = expiryDate
  else {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiryDate)
    if (m && validDate(+m[1], +m[2], +m[3])) expiry = m[1].slice(2) + m[2] + m[3]
    else if (expiryDate !== '') problems.push('badExpiry')
  }
  const box: SwapBox = { gtin: problems.includes('gtinDigits') ? gtin : gtin14, serialNumber, batchLot, expiry }
  const read = check(box, ctx, () => ({ scannedText: '', gtin, batchLot, serialNumber, expiryDate }), problems.includes('badExpiry'))
  if (problems.length === 0) return read
  const others = read.kind === 'invalid' ? read.problems.filter((p) => p !== 'gtinCheck' || !problems.includes('gtinDigits')) : []
  return { kind: 'invalid', box, problems: [...problems, ...others.filter((p) => !problems.includes(p))] }
}

/**
 * A paste as the reader takes it: trimmed, a spelled-out `<GS>` / `{GS}` turned into U+001D, a symbology identifier
 * (`]d2` DataMatrix, `]C1`, `]Q3`) and a leading FNC1 dropped. Shared with the waiver's paste (oms 1079).
 */
export function cleanPaste(pasted: string): string {
  let text = pasted.trim().replace(/<GS>|\{GS\}/gi, GS)
  text = text.replace(/^\][A-Za-z]\d/, '')
  if (text.startsWith(GS)) text = text.slice(1)
  return text
}

/** Each GS drawn as a visible mark, for the preview. */
export function showSeparators(text: string): string {
  return text.split(GS).join('⟨GS⟩')
}

// ---------------------------------------------------------------------------

/** The till's element-string loop. `swallowed`: the value of a variable field that ran to the end (no separator ended it). */
function parseElementString(text: string): { data: Partial<SwapBox>; problem: SwapProblem | null; swallowed: string } {
  const data: Partial<SwapBox> = {}
  const raw: Record<string, string> = {}
  let rest = text
  let swallowed = ''
  if (!rest.startsWith('01')) return { data, problem: 'notGs1', swallowed }
  while (rest.length > 0) {
    const ai = rest.slice(0, 2)
    if (ai in FIXED) {
      const len = FIXED[ai]
      if (rest.length < 2 + len) return { data: fill(data, raw), problem: ai === '01' ? 'notGs1' : 'unknownAi', swallowed }
      raw[ai] ??= rest.slice(2, 2 + len)
      rest = rest.slice(2 + len)
    } else if (VARIABLE.includes(ai)) {
      const field = rest.slice(2)
      let end = field.indexOf(GS)
      if (end < 0) end = field.indexOf(HASH)
      const value = end < 0 ? field : field.slice(0, end)
      if (end < 0) swallowed = value
      if (value.length > VARIABLE_MAX) return { data: fill(data, raw), problem: 'tooLong', swallowed }
      raw[ai] ??= value
      rest = end < 0 ? '' : field.slice(end + 1)
    } else return { data: fill(data, raw), problem: 'unknownAi', swallowed }
  }
  return { data: fill(data, raw), problem: null, swallowed }
}

function lostSeparator(box: Partial<SwapBox>, swallowed: string, lotAndExpiryOptional: boolean): boolean {
  if (swallowed === '') return false
  if (!box.serialNumber && swallowed.includes('21')) return true
  // A box that may lack its lot and expiry: a serial holding `10` or `17dddddd` is just a serial (the waiver's serial
  // match still refuses one that swallowed them, since the unit's own serial does not carry them).
  if (lotAndExpiryOptional) return false
  return (!box.expiry && /17\d{6}/.test(swallowed)) || (!box.batchLot && swallowed.includes('10'))
}

function fill(data: Partial<SwapBox>, raw: Record<string, string>): Partial<SwapBox> {
  if (raw['01'] !== undefined) data.gtin = raw['01']
  if (raw['21'] !== undefined) data.serialNumber = raw['21']
  if (raw['10'] !== undefined) data.batchLot = raw['10']
  if (raw['17'] !== undefined) data.expiry = raw['17']
  return data
}

/** `(01)…(17)…(10)…(21)…`, the text printed under a DataMatrix. */
function readHumanReadable(text: string): Partial<SwapBox> | null {
  const raw: Record<string, string> = {}
  const re = /\((\d{2})\)([^(]*)/g
  let consumed = 0
  for (let m = re.exec(text); m; m = re.exec(text)) {
    raw[m[1]] ??= m[2].trim()
    consumed += m[0].length
  }
  if (consumed !== text.length || raw['01'] === undefined) return null
  return fill({}, raw)
}

function fieldsOf(box: SwapBox) {
  return { gtin: box.gtin, batchLot: box.batchLot, serialNumber: box.serialNumber, expiryDate: box.expiry }
}

/** The till's checks on a read box: the four fields, the GTIN check digit, the charset, the expiry floor; then the warning. */
function check(box: Partial<SwapBox>, ctx: SwapContext, send: (box: SwapBox) => SwapSend, expiryKnownBad = false): SwapReading {
  const problems: SwapProblem[] = []
  const { gtin = '', serialNumber = '', batchLot = '', expiry = '' } = box
  if (!gtin) problems.push('noGtin')
  else if (!wellFormedGtin(gtin)) problems.push('gtinCheck')
  if (!serialNumber) problems.push('noSerial')
  if (!batchLot) problems.push('noLot')
  if (serialNumber.length > VARIABLE_MAX || batchLot.length > VARIABLE_MAX) problems.push('tooLong')
  else if ((serialNumber && !CHARSET.test(serialNumber)) || (batchLot && !CHARSET.test(batchLot))) problems.push('charset')
  if (!expiry) {
    if (!expiryKnownBad) problems.push('noExpiry')
  } else {
    const date = expiryDate(expiry)
    if (!date) problems.push('badExpiry')
    else if ((date.getTime() - ctx.now.getTime()) / 86_400_000 < EXPIRY_FLOOR_DAYS) problems.push('expired')
  }
  const full: SwapBox = { gtin, serialNumber, batchLot, expiry }
  if (problems.length > 0) return { kind: 'invalid', box: full, problems }
  const unit = ctx.unitGtin.trim()
  const warnings: SwapWarning[] = unit !== '' && /^\d{8,14}$/.test(unit) && unit.padStart(14, '0') !== gtin ? ['otherGtin'] : []
  return { kind: 'ok', box: full, send: send(full), warnings }
}

/** 14 ASCII digits closed by the GS1 mod-10 check digit (`Gs1Parser.IsWellFormedGtin`). */
function wellFormedGtin(gtin: string): boolean {
  if (!/^[0-9]{14}$/.test(gtin)) return false
  let sum = 0
  for (let i = 0; i < 13; i++) sum += Number(gtin[i]) * (i % 2 === 0 ? 3 : 1)
  return (10 - (sum % 10)) % 10 === Number(gtin[13])
}

/** `yyMMdd`, a day of `00` meaning the month's last day (the till's rule); local midnight, or null when not a date. */
function expiryDate(yymmdd: string): Date | null {
  if (!/^\d{6}$/.test(yymmdd)) return null
  const year = 2000 + Number(yymmdd.slice(0, 2))
  const month = Number(yymmdd.slice(2, 4))
  let day = Number(yymmdd.slice(4, 6))
  if (month < 1 || month > 12) return null
  if (day === 0) day = new Date(year, month, 0).getDate()
  return validDate(year, month, day) ? new Date(year, month - 1, day) : null
}

function validDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  return day <= new Date(year, month, 0).getDate()
}

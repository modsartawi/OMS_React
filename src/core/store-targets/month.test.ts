/**
 * oms 1063 (BackOffice spec 4974 / 4975-4977) — the target owner's month rules: a refused file's rows with their reasons,
 * what the publish offers (compare only, held by a warning and which, ready with how many stores), a correction's block,
 * amounts at their currency's decimals, and the compare's only-different filter.
 */
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import type { StChecks, StCompare, StCompareLine, StMonthAccess, StWarning } from '@/core/models/store-target-months'
import { amountText, changeText, compareRows, correctionBlock, correctionBody, currencyOfRows, decimalsFor, emptyCorrection, parseFigure, publishOffer, refusalProblems } from './month'

const refusal = (data: unknown, code = 'STT-006') =>
  new ApiError('business', 'The file is refused: 3 problem(s).', 400, [{ errorCode: code, internalErrorCode: '', errorMessage: 'The file is refused' }], data)

describe('a refused file lists every bad row with its reason (proof 1)', () => {
  it('🚩 every problem, by row then column, the file’s own (row 0) first', () => {
    const err = refusal({
      code: 'STT-006',
      problems: [
        { code: 'STT-009', row: 14, column: 'StoreCode', message: 'Store X999 is not known.' },
        { code: 'STT-006', row: 3, column: 'TSAmount', message: 'TSAmount 12.3456 has more than three decimals.' },
        { code: 'STT-002', row: 1, column: 'Bogus', message: 'Bogus is not a column.' },
        { code: 'STT-006', row: 3, column: 'CashAmount', message: 'CashAmount is not a number.' },
      ],
    })
    expect(refusalProblems(err).map((p) => [p.row, p.column, p.code])).toEqual([
      [1, 'Bogus', 'STT-002'],
      [3, 'CashAmount', 'STT-006'],
      [3, 'TSAmount', 'STT-006'],
      [14, 'StoreCode', 'STT-009'],
    ])
    expect(refusalProblems(err)[3].message).toBe('Store X999 is not known.')
  })

  it('a refusal without problems, a malformed one or another error lists none', () => {
    expect(refusalProblems(refusal(null))).toEqual([])
    expect(refusalProblems(refusal({ problems: 'x' }))).toEqual([])
    expect(refusalProblems(refusal({ problems: [{ row: 'a' }, null] }))).toEqual([])
    expect(refusalProblems(new Error('boom'))).toEqual([])
  })
})

const line = (storeCode: string, over: Partial<StCompareLine> = {}): StCompareLine => ({
  storeCode,
  inDraft: true,
  inTable: true,
  inLastMonth: true,
  untouched: false,
  differs: false,
  draft: {},
  table: {},
  lastMonth: {},
  vsTable: {},
  vsLastMonth: {},
  ...over,
})
const compare = (stores: StCompareLine[]): StCompare => ({
  month: '2026-12',
  lastMonth: '2026-11',
  columns: ['TSAmount'],
  tableColumns: ['TSAmount'],
  stores,
  total: line(''),
  afterPublish: {},
})
const warning = (code: string, storeCode: string, accepted: boolean): StWarning => ({
  code,
  storeCode,
  message: `${code} on ${storeCode}`,
  accepted,
  note: accepted ? 'seen' : '',
  acceptedBy: accepted ? 'owner1' : '',
  acceptedTime: accepted ? '2026-12-08T10:00:00' : null,
})
const checks = (warnings: StWarning[]): StChecks => ({ month: '2026-12', loads: 1, tolerance: 1, warnings, unaccepted: warnings.filter((w) => !w.accepted).length })
const owner: StMonthAccess = { canMaintain: true, canViewAll: false, canPublish: true }
const threeStores = compare([line('P101'), line('P102', { inTable: false }), line('P103', { inDraft: false, untouched: true })])

describe('what the publish offers', () => {
  it('🚩 with the publish switch off: compare only, never a publish (proof 3)', () => {
    expect(publishOffer({ access: { ...owner, canPublish: false }, hasDraft: true, checks: checks([]), compare: threeStores })).toEqual({ kind: 'compareOnly' })
    // A reader without the owner's grant reads the month; there is nothing to publish for them.
    expect(publishOffer({ access: { canMaintain: false, canViewAll: true, canPublish: false }, hasDraft: true, checks: checks([]), compare: threeStores }).kind).toBe('readOnly')
  })

  it('🚩 held while a warning is unaccepted, naming each (proof 2)', () => {
    const offer = publishOffer({
      access: owner,
      hasDraft: true,
      checks: checks([warning('STT-103', 'P101', false), warning('STT-105', 'P102', true), warning('STT-101', 'P104', false)]),
      compare: threeStores,
    })
    expect(offer.kind).toBe('held')
    expect(offer.kind === 'held' && offer.unaccepted.map((w) => [w.code, w.storeCode])).toEqual([
      ['STT-103', 'P101'],
      ['STT-101', 'P104'],
    ])
  })

  it('ready once every warning is accepted: how many stores it writes, new and replaced, and the ones it leaves', () => {
    expect(publishOffer({ access: owner, hasDraft: true, checks: checks([warning('STT-105', 'P102', true)]), compare: threeStores })).toEqual({
      kind: 'ready',
      stores: 2,
      inserted: 1,
      updated: 1,
      untouched: 1,
    })
  })

  it('nothing to publish without a draft; waiting while the checks or the compare are read', () => {
    expect(publishOffer({ access: owner, hasDraft: false, checks: undefined, compare: undefined }).kind).toBe('noDraft')
    // The draft still being read is not "no draft".
    expect(publishOffer({ access: owner, hasDraft: undefined, checks: undefined, compare: undefined }).kind).toBe('checking')
    expect(publishOffer({ access: owner, hasDraft: true, checks: undefined, compare: threeStores }).kind).toBe('checking')
    expect(publishOffer({ access: owner, hasDraft: true, checks: checks([]), compare: undefined }).kind).toBe('checking')
  })
})

describe('amounts at their currency’s decimals (proof 5)', () => {
  it('🚩 three decimals for a dinar store, two for a riyal store, grouped in Latin digits', () => {
    expect(amountText(1250.125, 'BHD')).toBe('1,250.125')
    expect(amountText(1250, 'BHD')).toBe('1,250.000')
    expect(amountText(1250.5, 'SAR')).toBe('1,250.50')
    expect(amountText(0, 'sar')).toBe('0.00')
  })

  it('a figure finer than its currency draws is never hidden: it keeps its third decimal', () => {
    expect(amountText(10.005, 'SAR')).toBe('10.005')
    expect(amountText(10.005, '')).toBe('10.005')
    expect(amountText(10.5, undefined)).toBe('10.50')
  })

  it('nothing for no figure; a change carries its sign', () => {
    expect(amountText(null, 'SAR')).toBe('')
    expect(amountText(undefined, 'SAR')).toBe('')
    expect(changeText(1.5, 'SAR')).toBe('+1.50')
    expect(changeText(-0.125, 'BHD')).toBe('-0.125')
    expect(changeText(0, 'BHD')).toBe('0.000')
  })

  it('a total over several currencies draws the finest of them; the rows say each store’s currency', () => {
    expect(decimalsFor(['SAR', 'BHD'])).toBe(3)
    expect(decimalsFor(['SAR'])).toBe(2)
    expect(decimalsFor([])).toBe(2)
    const rows: { storeCode: string; values: Record<string, string> }[] = [
      { storeCode: 'B001', values: { DocumentCurrency: 'BHD' } },
      { storeCode: 'P101', values: { DocumentCurrency: 'SAR' } },
      { storeCode: 'P102', values: {} },
    ]
    expect(currencyOfRows(rows)).toEqual({ B001: 'BHD', P101: 'SAR', P102: '' })
  })
})

describe('the compare, store by store', () => {
  const view = compare([
    line('P103', { differs: true }),
    line('P101'),
    line('P102', { inDraft: false, untouched: true }),
    line('P104', { inTable: false, differs: true }),
  ])

  it('every store by its code; only-different keeps the stores the draft changes and the ones it leaves out', () => {
    expect(compareRows(view, { onlyDifferent: false, store: '' }).map((l) => l.storeCode)).toEqual(['P101', 'P102', 'P103', 'P104'])
    expect(compareRows(view, { onlyDifferent: true, store: '' }).map((l) => l.storeCode)).toEqual(['P102', 'P103', 'P104'])
  })

  it('a store typed narrows it (any case, any part)', () => {
    expect(compareRows(view, { onlyDifferent: false, store: ' p10 ' }).length).toBe(4)
    expect(compareRows(view, { onlyDifferent: false, store: '103' }).map((l) => l.storeCode)).toEqual(['P103'])
  })
})

describe('correcting a store', () => {
  const before = { StoreCode: 'P101', TSAmount: 1000, CashAmount: 600, DocumentCurrency: 'SAR' }
  const filled = { ...emptyCorrection('P101'), reason: 'OTHER', figures: { TSAmount: '1200.5' } }

  it('a figure is a plain number of up to three decimals: no thousands separator, no comma decimal', () => {
    expect(parseFigure(' 1200.125 ')).toBe(1200.125)
    expect(parseFigure('-5')).toBe(-5)
    expect(parseFigure('1200.1234')).toBeNull()
    expect(parseFigure('1,200')).toBeNull()
    expect(parseFigure('12,5')).toBeNull()
    expect(parseFigure('')).toBeNull()
    expect(parseFigure('abc')).toBeNull()
  })

  it('Arabic-Indic digits and the Arabic decimal point read as the same number (an Arabic keyboard)', () => {
    expect(parseFigure('١٥٠٠٠')).toBe(15000)
    expect(parseFigure('١٢٠٠٫١٢٥')).toBe(1200.125)
    expect(parseFigure('۱۲۳')).toBe(123)
  })

  it('🚩 cannot be saved without a reason (proof 4)', () => {
    expect(correctionBlock({ ...filled, reason: '' }, before)).toBe('reason')
    expect(correctionBlock({ ...filled, reason: '  ' }, before)).toBe('reason')
    expect(correctionBlock(filled, before)).toBeNull()
  })

  it('names what else is missing: a bad figure, no change at all, a note too long, accepted warnings without a note', () => {
    expect(correctionBlock({ ...filled, figures: { TSAmount: '12,00' } }, before)).toBe('figure')
    expect(correctionBlock({ ...filled, figures: { TSAmount: '1000' } }, before)).toBe('noChange')
    expect(correctionBlock({ ...filled, figures: { TSAmount: '' } }, before)).toBe('noChange')
    expect(correctionBlock({ ...filled, note: 'x'.repeat(401) }, before)).toBe('noteTooLong')
    expect(correctionBlock({ ...filled, acceptWarnings: true }, before)).toBe('note')
    expect(correctionBlock({ ...filled, acceptWarnings: true, note: 'The road closure' }, before)).toBeNull()
  })

  it('the body the door takes: only the figures that change, the reason, the note trimmed, the request it answers', () => {
    expect(
      correctionBody({ ...filled, figures: { TSAmount: '1200.5', CashAmount: '600', InsuranceAmount: '' }, note: ' closed road ', requestId: 'Q1' }, before),
    ).toEqual({ store: 'P101', figures: { TSAmount: 1200.5 }, reason: 'OTHER', note: 'closed road', requestId: 'Q1', acceptWarnings: false })
    expect(correctionBody(filled, before)).not.toHaveProperty('requestId')
  })
})

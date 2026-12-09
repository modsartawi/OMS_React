/**
 * Oms 1067 (BackOffice spec 5005, doors 5012 `POST WasfatyWeb/ItemBlocks/Preview|Apply`) — the item block import: a file
 * or an Excel paste is PREVIEWED (block and unblock counts, invalid rows with their reasons), and Apply is enabled only on
 * a clean preview of the very text on screen; the apply answers a result per row. The cap is stated on the page.
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/core/api'
import { readItemBlockApplyResult, readItemBlockPreview } from '@/core/models/wasfaty-item-blocks'
import { drawWasfaty, seededWasfaty } from '@/core/wasfaty/test-render'
import en from '@/locales/en/wasfaty-item-block-import.json'
import ar from '@/locales/ar/wasfaty-item-block-import.json'
import { itemBlockImportApi } from './api'
import { canApply, EMPTY_IMPORT, importReducer, readImportFile, type ImportState } from './import-model'
import ItemBlockImportPage, { ImportPanel } from './ItemBlockImportPage'

const GRANT = ['WasfatyItemBlockImport:03']
const bundles = { 'wasfaty-item-block-import': { en, ar } }

const TEXT = 'S101\t100200\r\nS102\t100201\tx\r\n'
const CLEAN = readItemBlockPreview({
  cap: 5000,
  blockCount: 1,
  unblockCount: 1,
  rows: [
    { line: 1, storeCode: 'S101', itemNumber: '100200', action: 'Block' },
    { line: 2, storeCode: 'S102', itemNumber: '100201', action: 'Unblock' },
  ],
  invalidRows: [],
})
const DIRTY = readItemBlockPreview({
  cap: 5000,
  blockCount: 1,
  unblockCount: 0,
  rows: [{ line: 1, storeCode: 'S101', itemNumber: '100200', action: 'Block' }],
  invalidRows: [
    { line: 2, text: 'ZZZ9\t100201\tx', storeCode: 'ZZZ9', itemNumber: '100201', reason: 'UnknownStore' },
    { line: 4, text: 'S101', storeCode: 'S101', itemNumber: '', reason: 'WrongColumnCount' },
  ],
})

const pasted = (text: string): ImportState => importReducer(EMPTY_IMPORT, { type: 'paste', text })
const previewed = (s: ImportState, answer = CLEAN): ImportState => importReducer(s, { type: 'previewed', text: s.text, answer })

const panel = (state: ImportState, extra: Partial<Parameters<typeof ImportPanel>[0]> = {}, lng: 'en' | 'ar' = 'en') =>
  drawWasfaty(
    createElement(ImportPanel, { state, dispatch: () => {}, onPreview: () => {}, onApply: () => {}, previewing: false, applying: false, error: null, ...extra }),
    bundles,
    { client: seededWasfaty(GRANT), lng },
  )

/** The Apply button's tag. */
const applyTag = (html: string) => /<button[^>]*data-testid="item-block-apply"[^>]*>/.exec(html)?.[0] ?? ''
const isDisabled = (tag: string) => / disabled=""/.test(tag)

const okFetch = (data: unknown) =>
  vi.fn().mockResolvedValue({
    status: 200,
    ok: true,
    headers: new Headers(),
    json: async () => ({ statusCode: 200, success: true, message: '', errors: [], data }),
  } as unknown as Response)

afterEach(() => vi.unstubAllGlobals())

describe('the item block import (oms 1067)', () => {
  it('ItemBlockImport_ApplyDisabledUntilACleanPreview', () => {
    // Nothing yet, and a paste not previewed: no Apply.
    expect(canApply(EMPTY_IMPORT)).toBe(false)
    expect(isDisabled(applyTag(panel(EMPTY_IMPORT)))).toBe(true)
    expect(canApply(pasted(TEXT))).toBe(false)
    expect(isDisabled(applyTag(panel(pasted(TEXT))))).toBe(true)

    // A preview with invalid rows: still no Apply, and each invalid row shows its line and its reason.
    const dirty = previewed(pasted(TEXT), DIRTY)
    expect(canApply(dirty)).toBe(false)
    const dirtyHtml = panel(dirty)
    expect(isDisabled(applyTag(dirtyHtml))).toBe(true)
    expect(dirtyHtml).toMatch(/data-invalid-line="2"[^]*?ZZZ9[^]*?data-reason="UnknownStore"/)
    expect(dirtyHtml).toContain(en.reason.UnknownStore)
    expect(dirtyHtml).toMatch(/data-invalid-line="4"[^]*?data-reason="WrongColumnCount"/)
    expect(dirtyHtml).toContain(en.reason.WrongColumnCount)

    // A clean preview: Apply, with the block and unblock counts.
    const clean = previewed(pasted(TEXT))
    expect(canApply(clean)).toBe(true)
    const cleanHtml = panel(clean)
    expect(isDisabled(applyTag(cleanHtml))).toBe(false)
    expect(cleanHtml).toMatch(/data-testid="item-block-block-count"[^>]*>1</)
    expect(cleanHtml).toMatch(/data-testid="item-block-unblock-count"[^>]*>1</)

    // The text changes after the preview: the preview no longer speaks for it — no Apply until previewed again.
    const edited = importReducer(clean, { type: 'paste', text: TEXT + 'S103\t100202\r\n' })
    expect(canApply(edited)).toBe(false)
    expect(isDisabled(applyTag(panel(edited)))).toBe(true)

    // An empty clean preview (nothing to do) is not something to apply either.
    const empty = previewed(pasted('\r\n'), readItemBlockPreview({ cap: 5000, blockCount: 0, unblockCount: 0, rows: [], invalidRows: [] }))
    expect(canApply(empty)).toBe(false)

    // While a preview or an apply is on its way: no Apply.
    expect(isDisabled(applyTag(panel(clean, { applying: true })))).toBe(true)
    expect(isDisabled(applyTag(panel(clean, { previewing: true })))).toBe(true)
  })

  it('the apply shows a result per row, and Apply stays off until the next preview', () => {
    const clean = previewed(pasted(TEXT))
    const result = readItemBlockApplyResult({
      blockCount: 1,
      unblockCount: 1,
      blockedTime: '2026-12-09T10:15:00',
      rows: [
        { line: 1, storeCode: 'S101', itemNumber: '100200', action: 'Block', outcome: 'AlreadyBlocked' },
        { line: 2, storeCode: 'S102', itemNumber: '100201', action: 'Unblock', outcome: 'Unblocked' },
      ],
    })
    const applied = importReducer(clean, { type: 'applied', text: clean.text, result })
    expect(canApply(applied)).toBe(false)
    const html = panel(applied)
    expect(isDisabled(applyTag(html))).toBe(true)
    expect(html).toMatch(/data-result-line="1"[^]*?S101[^]*?data-outcome="AlreadyBlocked"/)
    expect(html).toContain(en.outcome.AlreadyBlocked)
    expect(html).toMatch(/data-result-line="2"[^]*?data-outcome="Unblocked"/)
    expect(html).toContain(en.outcome.Unblocked)
  })

  it('an apply refused for invalid rows says nothing was applied', () => {
    const err = new ApiError('business', 'invalid rows', 400, [{ errorCode: 'WIB-00001', errorMessage: 'invalid rows', internalErrorCode: '' }])
    const html = panel(previewed(pasted(TEXT)), { error: err })
    expect(html).toMatch(/data-refusal="WIB-00001"/)
    expect(html).toContain(en.refusal['WIB-00001'])
  })

  it('the cap is stated on the page, in both languages', () => {
    const html = panel(EMPTY_IMPORT)
    expect(html).toMatch(/data-testid="item-block-cap"[^>]*>[^<]*5,000/)
    expect(panel(EMPTY_IMPORT, {}, 'ar')).toMatch(/data-testid="item-block-cap"/)
  })

  // Review O2 (spec 5005): an edit during an apply used to reset the mutation, and the applied result vanished though the
  // server wrote. While a preview or an apply is on its way, the text, the file and Clear take no input.
  it('while busy the text, the file and Clear are disabled', () => {
    const clean = previewed(pasted(TEXT))
    for (const busy of [{ applying: true }, { previewing: true }]) {
      const html = panel(clean, busy)
      expect(isDisabled(/<textarea[^>]*data-testid="item-block-text"[^>]*>/.exec(html)?.[0] ?? '')).toBe(true)
      expect(isDisabled(/<input[^>]*data-testid="item-block-file"[^>]*>/.exec(html)?.[0] ?? '')).toBe(true)
      expect(isDisabled(/<button[^>]*data-testid="item-block-clear"[^>]*>/.exec(html)?.[0] ?? '')).toBe(true)
    }
    const idle = panel(clean)
    expect(isDisabled(/<textarea[^>]*data-testid="item-block-text"[^>]*>/.exec(idle)?.[0] ?? '')).toBe(false)
  })

  // Review O6 + O7: over the cap nothing applies (the whole file is refused), and every number set into a sentence is
  // isolated (FSI … PDI) so it reads whole in Arabic.
  it('over the cap says nothing applies, and numbers in sentences are isolated', () => {
    const over = Array.from({ length: 5001 }, (_, i) => `S101\t${100000 + i}`).join('\n')
    const html = panel(pasted(over))
    expect(html).toMatch(/data-over-cap="true"/)
    expect(html).toContain('nothing is applied')
    expect(html).toMatch(/data-testid="item-block-cap"[^>]*>[^<]*\u20685,000\u2069/)
    const invalid = panel(previewed(pasted(TEXT), readItemBlockPreview({
      cap: 5000, blockCount: 0, unblockCount: 0, rows: [],
      invalidRows: [{ line: 5001, text: 'S101\t1', storeCode: 'S101', itemNumber: '1', reason: 'OverCap' }],
    })))
    expect(invalid).toMatch(/data-reason="OverCap"[^>]*>[^<]*\u20685,000\u2069/)
  })

  it('ItemBlockImport_PastedRows_SameAsFile', async () => {
    const content = 'S101\t100200\r\nS102\t100201\tX\r\n\r\nS103\t100202\r\n'
    const utf8 = new File([new Uint8Array([0xef, 0xbb, 0xbf]), content], 'blocks.txt', { type: 'text/plain' })
    // Excel's "Unicode Text" save: UTF-16LE with its byte-order mark.
    const utf16 = new File([new Uint8Array([0xff, 0xfe]), new Uint8Array([...content].flatMap((c) => [c.charCodeAt(0), 0]))], 'blocks-unicode.txt')

    const fromPaste = pasted(content)
    const fromFile = importReducer(EMPTY_IMPORT, { type: 'file', name: 'blocks.txt', text: await readImportFile(utf8) })
    const fromUnicodeFile = importReducer(EMPTY_IMPORT, { type: 'file', name: 'blocks-unicode.txt', text: await readImportFile(utf16) })
    expect(fromFile.text).toBe(fromPaste.text)
    expect(fromUnicodeFile.text).toBe(fromPaste.text)
    expect(fromFile.origin).toEqual({ kind: 'file', name: 'blocks.txt' })
    expect(fromPaste.origin).toEqual({ kind: 'paste' })

    // The door receives the same body for both, for the preview and for the apply.
    const fetchStub = okFetch({ cap: 5000, blockCount: 0, unblockCount: 0, rows: [], invalidRows: [] })
    vi.stubGlobal('fetch', fetchStub)
    await itemBlockImportApi.preview(fromPaste.text)
    await itemBlockImportApi.preview(fromFile.text)
    await itemBlockImportApi.apply(fromUnicodeFile.text)
    const calls = fetchStub.mock.calls as [string, RequestInit][]
    expect(calls[0][0]).toMatch(/WasfatyWeb\/ItemBlocks\/Preview$/)
    expect(calls[2][0]).toMatch(/WasfatyWeb\/ItemBlocks\/Apply$/)
    expect(calls[0][1].method).toBe('POST')
    expect(JSON.parse(String(calls[0][1].body))).toEqual({ text: content })
    expect(calls[1][1].body).toBe(calls[0][1].body)
    expect(calls[2][1].body).toBe(calls[0][1].body)

    // The page draws the same preview whichever road the text came by.
    const strip = (html: string) => html.replace(/data-origin="[^"]*"/g, '').replace(/<p [^>]*data-testid="item-block-origin"[^>]*>[^<]*<\/p>/, '')
    expect(strip(panel(previewed(fromFile)))).toBe(strip(panel(previewed(fromPaste))))
  })

  it('🚩 without the grant: the denial, no import', () => {
    const html = drawWasfaty(createElement(ItemBlockImportPage), bundles, { client: seededWasfaty(['WasfatyItemBlockInquiry:03']) })
    expect(html).toContain(en.access.deniedTitle)
    expect(html).not.toContain('item-block-apply')
  })

  it('with the grant: the page draws its empty panel', () => {
    const html = drawWasfaty(createElement(ItemBlockImportPage), bundles, { client: seededWasfaty(GRANT) })
    expect(html).toContain('data-testid="item-block-apply"')
    expect(html).toContain(en.title)
  })
})

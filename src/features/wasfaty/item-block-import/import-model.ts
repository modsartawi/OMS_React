/**
 * The item block import's state (oms 1067), pure: the text on screen (a file's or a paste's — the SAME field, so both
 * roads send the same request), the preview that was asked for WHICH text, and the apply's result.
 *
 * 🔑 Apply is enabled only by a CLEAN preview of the very text on screen: any change of the text drops the preview and the
 * result, so a preview can never vouch for rows it did not see.
 */
import type { ItemBlockApplyResult, ItemBlockPreview } from '@/core/models/wasfaty-item-blocks'

export type ImportOrigin = { kind: 'none' } | { kind: 'paste' } | { kind: 'file'; name: string }

export interface ImportState {
  text: string
  origin: ImportOrigin
  /** The last preview and the text it was asked for. */
  preview: { text: string; answer: ItemBlockPreview } | null
  /** The last apply's per-row result and the text it applied. */
  result: { text: string; answer: ItemBlockApplyResult } | null
}

export type ImportAction =
  | { type: 'paste'; text: string }
  | { type: 'file'; name: string; text: string }
  | { type: 'previewed'; text: string; answer: ItemBlockPreview }
  | { type: 'applied'; text: string; result: ItemBlockApplyResult }
  | { type: 'clear' }

export const EMPTY_IMPORT: ImportState = { text: '', origin: { kind: 'none' }, preview: null, result: null }

export function importReducer(state: ImportState, action: ImportAction): ImportState {
  switch (action.type) {
    case 'paste':
      if (action.text === state.text && state.origin.kind === 'paste') return state
      return { text: action.text, origin: action.text === '' ? { kind: 'none' } : { kind: 'paste' }, preview: null, result: null }
    case 'file':
      return { text: action.text, origin: { kind: 'file', name: action.name }, preview: null, result: null }
    case 'previewed':
      // An answer for a text no longer on screen (edited while it was on its way) is dropped.
      if (action.text !== state.text) return state
      return { ...state, preview: { text: action.text, answer: action.answer }, result: null }
    case 'applied':
      if (action.text !== state.text) return state
      return { ...state, result: { text: action.text, answer: action.result } }
    case 'clear':
      return EMPTY_IMPORT
  }
}

/** The preview that speaks for the text on screen, or null. */
export function currentPreview(state: ImportState): ItemBlockPreview | null {
  return state.preview !== null && state.preview.text === state.text ? state.preview.answer : null
}

/** A clean preview (no invalid rows, at least one row) of the text on screen, not yet applied. */
export function canApply(state: ImportState): boolean {
  const preview = currentPreview(state)
  if (preview === null || state.result !== null) return false
  return preview.invalidRows.length === 0 && preview.rows.length > 0
}

/** The non-blank lines of the text — the rows the server will count against the cap. */
export function rowCount(text: string): number {
  return text.split(/\r\n|\n|\r/).filter((line) => line.trim() !== '').length
}

/**
 * A chosen file's text. A tab-separated file from Excel comes UTF-8 (with or without its byte-order mark) or, saved as
 * "Unicode Text", UTF-16LE with its mark: both read as the very text a paste of the same cells gives.
 */
export async function readImportFile(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  // The UTF-8 decoder drops a leading byte-order mark itself.
  return new TextDecoder('utf-8').decode(bytes)
}

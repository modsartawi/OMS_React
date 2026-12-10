/**
 * The upload of Wasfaty logins from Excel (oms 1086, BackOffice 5064), shared by the stores and the staff page: pick an
 * `.xlsx`, Preview it, Apply the same file with the preview's hash, download the refused rows.
 *
 * 🔑 The picked `File` lives in this state only — React memory for as long as the panel is open. It is never put in the
 * page address or in local storage, and the server keeps nothing between the two calls: the apply sends the file again.
 */
import { textSheet, writeWorkbook, xlsxFileName } from '@/core/util/grid-xlsx'
import type { WasfatyUploadResult, WasfatyUploadRow } from '@/core/models/wasfaty-login'

export interface UploadState {
  file: File | null
  /** The preview of `file` — never of a file picked before it. */
  preview: WasfatyUploadResult | null
  /** The apply's answer for `file`; once there, Apply is off until a new pick and preview. */
  result: WasfatyUploadResult | null
}

export const EMPTY_UPLOAD: UploadState = { file: null, preview: null, result: null }

export type UploadAction =
  | { type: 'pick'; file: File | null }
  | { type: 'previewed'; file: File; answer: WasfatyUploadResult }
  | { type: 'applied'; file: File; result: WasfatyUploadResult }

export function uploadReducer(state: UploadState, action: UploadAction): UploadState {
  switch (action.type) {
    case 'pick':
      return { file: action.file, preview: null, result: null }
    case 'previewed':
      // An answer for a file no longer picked speaks for nothing on screen.
      return action.file === state.file ? { ...state, preview: action.answer, result: null } : state
    case 'applied':
      return action.file === state.file ? { ...state, result: action.result } : state
  }
}

/** The rows an apply writes: the new and the changed. */
export const applyCount = (answer: WasfatyUploadResult): number => answer.counts.new + answer.counts.update

export const canApplyUpload = (state: UploadState): boolean =>
  state.file !== null && state.preview !== null && state.result === null && state.preview.sha256 !== '' && applyCount(state.preview) > 0

/** What Apply sends: the very file previewed and its preview's hash — or null when there is nothing to apply. */
export const applyRequest = (state: UploadState): { file: File; sha256: string } | null =>
  canApplyUpload(state) ? { file: state.file!, sha256: state.preview!.sha256 } : null

/** The multipart body of the two doors: `file`, and on apply `sha256`. */
export function uploadForm(file: File, sha256?: string): FormData {
  const form = new FormData()
  form.append('file', file, file.name)
  if (sha256 !== undefined) form.append('sha256', sha256)
  return form
}

/** A data column of the refused-rows sheet: the template's header and the row's normalised value. Never a password. */
export interface UploadColumn {
  header: string
  text: (row: WasfatyUploadRow) => string
}

/**
 * The refused rows as a sheet (pure): the row number, the template's columns WITHOUT the password, and the reason. Only
 * `outcome == 'refused'` rows; a row's password state (set / kept) is not written either.
 */
export function refusedRowsSheet(
  answer: WasfatyUploadResult,
  columns: readonly UploadColumn[],
  label: (key: 'row' | 'reason') => string,
  reason: (row: WasfatyUploadRow) => string,
): { header: string[]; body: string[][] } {
  return {
    header: [label('row'), ...columns.map((c) => c.header), label('reason')],
    body: answer.rows.filter((r) => r.outcome === 'refused').map((r) => [String(r.row), ...columns.map((c) => c.text(r)), reason(r)]),
  }
}

/** Write the refused rows to `<fileBase>-<stamp>.xlsx`, in the browser (no call). */
export async function downloadRefusedRows(sheet: { header: string[]; body: string[][] }, sheetName: string, fileBase: string): Promise<void> {
  await writeWorkbook([textSheet(sheetName.slice(0, 31), sheet.header, sheet.body)], xlsxFileName(fileBase))
}

/** `This code is already on row N` → N, for the page's own words; `''` when the message names none. */
export const earlierRow = (message: string): string => /row\s+(\d+)/i.exec(message)?.[1] ?? ''

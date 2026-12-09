/**
 * A Wasfaty look-up's list to Excel (oms 1066): the rows as read (every one of them, not paged), one text column per
 * declared column, through the core writer (`@/core/util/grid-xlsx`). A column declares its header key and how a row
 * reads as text, so the grid and the file show the same thing.
 */
import { textSheet, writeWorkbook, xlsxFileName } from '@/core/util/grid-xlsx'

export interface ExportColumn<T> {
  /** The column's key; its header is `t(<headerPrefix>.<key>)`. */
  key: string
  text: (row: T) => string
}

/** The sheet's header row and body, as plain text. Pure. */
export function lookupSheetRows<T>(
  columns: readonly ExportColumn<T>[],
  rows: readonly T[],
  header: (key: string) => string,
): { header: string[]; body: string[][] } {
  return { header: columns.map((c) => header(c.key)), body: rows.map((row) => columns.map((c) => c.text(row))) }
}

/** Write the rows as one sheet named `sheetName` to `<fileBase>-<stamp>.xlsx`. */
export async function exportLookup<T>(
  columns: readonly ExportColumn<T>[],
  rows: readonly T[],
  header: (key: string) => string,
  sheetName: string,
  fileBase: string,
): Promise<void> {
  const sheet = lookupSheetRows(columns, rows, header)
  await writeWorkbook([textSheet(sheetName.slice(0, 31), sheet.header, sheet.body)], xlsxFileName(fileBase))
}

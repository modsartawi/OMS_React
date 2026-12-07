import type { XlsxSheet } from '@/core/util/grid-xlsx'
import type { MaterialStockCell } from '@/core/models/materials'

// The Return PO figure on a stock cell (BackOffice ticket 4914): stock on a Return PO to the
// warehouse not yet issued, as Stock Visibility keeps it (SIS.Stock 093). Shared by the two
// features that draw the stock door's cells — the stock check and the material detail's Stock
// tab — which may not import each other (.claude/rules/feature-structure.md).

type ReturnPoFlags = Pick<MaterialStockCell, 'returnPo' | 'returnPoSubtracted'>

/**
 * True when the cell carries a Return PO figure that ATP does NOT yet have taken off — Stock
 * Visibility is only recording it (mode Record). The cell then shows a "not subtracted yet"
 * marker, so ATP + Return PO is not read as a mistake. In mode Subtract (or with no figure) the
 * number is shown plain.
 */
export const returnPoAwaiting = (cell: ReturnPoFlags): boolean => cell.returnPo > 0 && !cell.returnPoSubtracted

/**
 * The grid's sheet with one more column, `header`, saying for each written row whether its ATP
 * has the Return PO figure taken off (`yes` / `no`). A marker does not survive into a cell value,
 * so the export carries it as its own column. `sheet.rows` are the rows the sheet wrote, in order.
 */
export function withReturnPoSubtracted<T extends ReturnPoFlags>(
  sheet: XlsxSheet & { rows: T[]; count: number },
  header: string,
  yes: string,
  no: string,
): XlsxSheet & { rows: T[]; count: number } {
  const [head, ...body] = sheet.data
  return {
    ...sheet,
    data: [
      [...(head ?? []), { value: header, fontWeight: 'bold' as const }],
      ...body.map((row, i) => [...row, { type: String, value: sheet.rows[i]?.returnPoSubtracted ? yes : no }]),
    ],
    columns: sheet.columns ? [...sheet.columns, { width: Math.min(60, Math.max(8, header.length + 2)) }] : undefined,
  }
}

/**
 * The insurance invoices grid's rows (ticket 1012). Pure.
 *
 * AG Grid Community has no master/detail, so an expanded invoice's returns are one FULL-WIDTH row inserted right under it
 * (`isFullWidthRow`), as tall as its header and its returns. The invoices keep the server's order (newest first): the grid
 * never sorts a capped list.
 */
import type { InvoiceRow } from './wire'

export type GridRow =
  | { kind: 'invoice'; id: string; invoice: InvoiceRow; expandable: boolean; expanded: boolean }
  | { kind: 'returns'; id: string; invoice: InvoiceRow }

/** The returns panel's header line, and its padding. */
export const DETAIL_HEADER = 28
const DETAIL_PADDING = 8

export function gridRows(rows: readonly InvoiceRow[], expanded: ReadonlySet<string>): GridRow[] {
  return rows.flatMap((invoice): GridRow[] => {
    const expandable = invoice.returns.length > 0
    const open = expandable && expanded.has(invoice.transactionId)
    const head: GridRow = { kind: 'invoice', id: invoice.transactionId, invoice, expandable, expanded: open }
    return open ? [head, { kind: 'returns', id: `${invoice.transactionId}/returns`, invoice }] : [head]
  })
}

/** Open a closed invoice, close an open one. */
export function toggle(expanded: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(expanded)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

export const rowHeightOf = (row: GridRow, lineHeight: number): number =>
  row.kind === 'returns' ? DETAIL_HEADER + row.invoice.returns.length * lineHeight + DETAIL_PADDING : lineHeight

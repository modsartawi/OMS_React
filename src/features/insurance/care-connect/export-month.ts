import type { TFunction } from 'i18next'
import type { CareConnectListRow } from '@/core/models/care-connect-support'
import type { ExportMonthSource } from '@/core/inquiry-export/export-month'
import { stripIsolates } from '@/core/util/bidi'
import { formatDateTime } from '@/core/util/date-format'
import { addDays, localToday, type LocalDate } from '@/core/util/date-window'
import { DEFAULT_RANGE_DAYS, type ListFilters } from './filter'
import { reasonText, statusText } from './words'

/**
 * Export month… on the Bupa Care Connect list (BackOffice ticket 4605, on spec 4314's inquiry export rail). Pure — the
 * page only hands it to the shared split button.
 *
 * - `filters`: the APPLIED filters (the address's, never a draft) under the wire's keys — `view`, `reason`, `status`,
 *   `store`, `search` (the page's `q`); a blank one is left out. The dates are never a filter: they are the request's
 *   range, and the job reads one day of the order's entry time at a time, even with a search.
 * - `range`: the applied dates, an open end filled exactly as the list's door fills it (To = today; From = the
 *   `DEFAULT_RANGE_DAYS` days ending on To), so the dialog opens on the rows the list is showing.
 * - `columnDefs`: no grid is mounted (a plain table), so the table's columns stand in, in its order, with the header
 *   text it shows. The masked mobile is not a column of the list, so the file has none either.
 */

/** The list's columns, in the table's order — the wire's column ids. */
export const CARE_CONNECT_EXPORT_COLUMNS = ['order', 'erx', 'member', 'store', 'placed', 'status', 'lines', 'invoice', 'why'] as const
export type CareConnectExportColumn = (typeof CARE_CONNECT_EXPORT_COLUMNS)[number]

/** The applied range, an open end filled as the server fills it. Local calendar days (`no-utc-time`). */
export function exportRange(f: Pick<ListFilters, 'from' | 'to'>, today: LocalDate = localToday()): { from: LocalDate; to: LocalDate } {
  const to = f.to || today
  return { from: f.from || addDays(to, -(DEFAULT_RANGE_DAYS - 1)), to }
}

export function careConnectExportMonth(
  f: ListFilters,
  header: (id: CareConnectExportColumn) => string,
  today: LocalDate = localToday(),
): ExportMonthSource {
  const filters: Record<string, string> = { view: f.view }
  if (f.reason) filters.reason = f.reason
  if (f.status) filters.status = f.status
  if (f.store) filters.store = f.store
  if (f.q) filters.search = f.q
  return {
    gridApi: null,
    columnDefs: CARE_CONNECT_EXPORT_COLUMNS.map((colId) => ({ colId, headerName: header(colId) })),
    filters,
    range: exportRange(f, today),
  }
}

/** Quick export's file name stem (a machine name, the same in both languages; stamped by `xlsxFileName`). */
export const CARE_CONNECT_QUICK_FILE = 'care-connect'

/**
 * Quick export: the rows on screen (this page), one text cell per column in the table's words. Isolates are stripped —
 * a file is never a bidi sink.
 */
export function careConnectQuickRows(t: TFunction, rows: readonly CareConnectListRow[], agingDays: number): string[][] {
  return rows.map((row) =>
    [
      row.documentNo,
      row.erxOrderNo,
      row.memberId,
      row.storeCode,
      formatDateTime(row.placedAt),
      statusText(t, row.status),
      String(row.lines),
      row.invoiceNo,
      row.reasons.map((r) => reasonText(t, r, agingDays)).join(', '),
    ].map((cell) => stripIsolates(String(cell ?? '')).trim()),
  )
}

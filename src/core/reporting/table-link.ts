/**
 * **The link inside the same result** (BackOffice 4920, spec 4915): a row of one result table narrows another table of the
 * same run — "this day's stores". It is the target tab's OWN grid column filter, so the narrowing is read through the page
 * door like any filter the user sets (no new call, no new run), and clearing it in the grid restores every row.
 */
import type { ReportTableLink, ReportTableSchema } from './api'
import { dayOf } from './drill-down'

/** A grid's filter model: AG Grid's, keyed by column, as the page door reads it. */
export type FilterModel = Record<string, unknown>

/**
 * The target column's filter for `row`'s value, as that column's own grid filter holds it (see `gridColumns`): a day for a
 * Date / DateTime column (whole days on the server), the set filter on a frozen Text key column, text / number equals
 * otherwise. Null when the row has no value there (the pinned total rows).
 */
export function linkFilter(link: ReportTableLink, row: Record<string, unknown>, target: ReportTableSchema): FilterModel | null {
  const index = target.columns.findIndex((c) => c.key === link.targetColumn)
  if (index < 0) return null
  const column = target.columns[index]
  const cell = row[link.column]
  if (cell == null || cell === '') return null
  switch (column.type) {
    case 'Date':
    case 'DateTime': {
      const day = dayOf(cell)
      return day ? { [column.key]: { filterType: 'date', type: 'equals', dateFrom: `${day} 00:00:00`, dateTo: null } } : null
    }
    case 'Number': {
      const n = Number(cell)
      return Number.isFinite(n) ? { [column.key]: { filterType: 'number', type: 'equals', filter: n } } : null
    }
    default:
      return index < target.frozen
        ? { [column.key]: { filterType: 'set', values: [cell] } }
        : { [column.key]: { filterType: 'text', type: 'equals', filter: String(cell) } }
  }
}

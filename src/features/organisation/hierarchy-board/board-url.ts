/**
 * The board's URL (ticket 1001), pure: `?day=` (as-of, absent = today), `?focus=` (a position id), `?line=` (absent =
 * Operations). Read with `@/core/ui/use-url-query`, so a link opens the same view.
 */
import { OPS_LINE } from './line-view'

export interface BoardQuery {
  day: string | null
  focus: string | null
  line: string
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

export function boardQueryFromParams(params: URLSearchParams): BoardQuery {
  const day = params.get('day')
  return {
    day: day && DAY.test(day) ? day : null,
    focus: params.get('focus') || null,
    line: params.get('line') || OPS_LINE,
  }
}

export function boardQueryToParams(q: BoardQuery): URLSearchParams {
  const p = new URLSearchParams()
  if (q.day) p.set('day', q.day)
  if (q.focus) p.set('focus', q.focus)
  if (q.line && q.line !== OPS_LINE) p.set('line', q.line)
  return p
}

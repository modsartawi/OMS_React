import { formatRange } from '@/core/util/bidi'
import type { ReportJob } from './api'

/**
 * A report's stored parameters as one line of values (the viewer's Parameters sheet holds them labelled). Shared by
 * My reports & exports (4831) and Report runs (audit) (4833). `words.rows(n)` names a pasted-rows value (review O1).
 */
export function parametersLine(
  job: ReportJob,
  words: { all: string; yes: string; no: string; rows: (n: number) => string },
): string {
  let values: Record<string, unknown> = {}
  try {
    const parsed: unknown = JSON.parse(job.parametersJson || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) values = parsed as Record<string, unknown>
  } catch {
    return ''
  }
  const one = (v: unknown): string => {
    if (v == null || v === '') return words.all
    if (typeof v === 'boolean') return v ? words.yes : words.no
    if (Array.isArray(v)) {
      if (v.length === 0) return words.all
      // Pasted rows (BackOffice 5010) are stored as objects keyed by column: name how many, not "[object Object]".
      if (v.every((x) => x !== null && typeof x === 'object' && !Array.isArray(x))) return words.rows(v.length)
      return v.map(String).join(', ')
    }
    if (typeof v === 'object') {
      const r = v as { from?: unknown; to?: unknown }
      if ('from' in r || 'to' in r) return formatRange(String(r.from ?? ''), String(r.to ?? ''))
      return JSON.stringify(v)
    }
    return String(v)
  }
  return Object.values(values).map(one).join(' · ')
}

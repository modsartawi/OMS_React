/**
 * The **report address** (BackOffice 4918, spec 4915): the reporting console's `?report=<key>` address, which may also
 * carry parameter values so the report's form opens filled in — and not run. A drill-down (4919) builds it from a result
 * row; a pasted link reads the same. Shared here because the console (a feature) reads it and the result viewer (core)
 * builds it.
 *
 * The format, one entry per parameter, every parameter key behind `p.` so none can clash with the console's own
 * `report` / `folder` / `q`:
 *
 * - date range: `p.<key>.from=YYYY-MM-DD&p.<key>.to=YYYY-MM-DD` (one day: both ends the same day);
 * - code list: `p.<key>=A,B,C` (one entry, comma-separated — the form splits a list on commas anyway);
 * - flag: `p.<key>=1` (on) or `p.<key>=0` (off);
 * - choice: `p.<key>=<option>`.
 *
 * Constants are never carried. A key the report does not declare is ignored by the reader.
 */

export const REPORTING_CONSOLE_PATH = '/reporting/console'

export type AddressValue =
  | { kind: 'dateRange'; from: string; to: string }
  | { kind: 'codeList'; codes: string[] }
  | { kind: 'flag'; on: boolean }
  | { kind: 'choice'; value: string }

/** The parameter kinds as the report definition names them (`constant` is never carried). */
export type AddressKind = AddressValue['kind'] | 'constant'

const PREFIX = 'p.'

/** The console's address for `reportKey`, carrying `values` in insertion order. No values: the address of today. */
export function reportAddress(reportKey: string, values: Record<string, AddressValue> = {}): string {
  const params = new URLSearchParams({ report: reportKey })
  for (const [key, value] of Object.entries(values)) {
    const name = PREFIX + key
    switch (value.kind) {
      case 'dateRange':
        params.append(`${name}.from`, value.from)
        params.append(`${name}.to`, value.to)
        break
      case 'codeList':
        params.append(name, value.codes.join(','))
        break
      case 'flag':
        params.append(name, value.on ? '1' : '0')
        break
      case 'choice':
        params.append(name, value.value)
        break
    }
  }
  return `${REPORTING_CONSOLE_PATH}?${params.toString()}`
}

/** The parameter values the address carries (its `p.` entries) as one string: equal for equal values, `''` for none. */
export function addressValuesKey(params: URLSearchParams): string {
  return [...params.entries()]
    .filter(([name]) => name.startsWith(PREFIX))
    .map(([name, value]) => `${name}=${value}`)
    .join('&')
}

/** A calendar day `YYYY-MM-DD` that exists; anything else reads as blank. */
function day(text: string | null): string {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return ''
  const parsed = new Date(text + 'T00:00:00Z')
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text ? text : ''
}

/**
 * The value the address carries for parameter `key` of `kind`, or undefined when it carries none (or, for a flag, one that
 * is neither `1` nor `0`). A malformed day reads as a blank end, so the form shows its usual "required" error.
 */
export function readAddressValue(params: URLSearchParams, key: string, kind: AddressKind): AddressValue | undefined {
  const name = PREFIX + key
  switch (kind) {
    case 'dateRange': {
      const from = params.get(`${name}.from`)
      const to = params.get(`${name}.to`)
      if (from === null && to === null) return undefined
      return { kind, from: day(from), to: day(to) }
    }
    case 'codeList': {
      const text = params.get(name)
      if (text === null) return undefined
      return { kind, codes: text.split(',').map((c) => c.trim()).filter((c) => c.length > 0) }
    }
    case 'flag': {
      const text = params.get(name)
      return text === '1' ? { kind, on: true } : text === '0' ? { kind, on: false } : undefined
    }
    case 'choice': {
      const text = params.get(name)
      return text === null ? undefined : { kind, value: text }
    }
    default:
      return undefined
  }
}

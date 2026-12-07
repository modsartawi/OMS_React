/**
 * The supply room's forecast accuracy, pure (oms 1050; BackOffice spec 4791 ticket 4799): what the page reads off the room's
 * `forecast` member. The server measures every figure (`DpForecastAccuracyView`); the page reads the bias's sign into words,
 * lays the rows out per warehouse and per speed class, and keeps one night per week of the 13 weeks behind. By class and
 * category only, never per item.
 */
import type { CcForecastFigures, CcForecastPoint, CcSupplyForecast } from '@/core/models/command-center'

/**
 * The bias in words: `over` = the forecast ran over the sales (ordered too much), `under` = too little, `even` = it shows as
 * 0.0%, `unknown` = nothing was sold (the server sends null).
 */
export type BiasWord = 'over' | 'under' | 'even' | 'unknown'

export const BIAS_WORDS: readonly BiasWord[] = ['over', 'under', 'even', 'unknown']

/** The sign of a bias share, as the page writes it (one decimal of a percent: under 0.05% either way is on the mark). */
export function biasWord(bias: number | null | undefined): BiasWord {
  if (bias == null || !Number.isFinite(bias)) return 'unknown'
  const tenths = Math.round(Math.abs(bias) * 1000)
  if (tenths === 0) return 'even'
  return bias > 0 ? 'over' : 'under'
}

/** One figure the page draws: a class's error and bias; `storeItems` null where the server sent no row. */
export interface ForecastCell {
  speedClass: string
  /** False where the server sent no row for the class (not measured there): never read as "nothing sold". */
  measured: boolean
  storeItems: number | null
  error: number | null
  bias: number | null
  biasWord: BiasWord
}

export interface ForecastCategoryRow extends ForecastCell {
  category: string
}

export interface ForecastWeek {
  /** The last day of the week (`yyyy-MM-dd`): the night measured, then every 7 days before it. */
  weekEnding: string
  /** The stored night read for the week (its latest); `''` when no night of the week was stored (a gap). */
  night: string
  cells: ForecastCell[]
}

export type ForecastSection =
  | { state: 'absent' }
  /** The server's read threw: "could not be read", never "not available yet". */
  | { state: 'readFailed' }
  | { state: 'notYet'; daysKept: number; daysNeeded: number; keptSince: string }
  | {
      state: 'ready'
      night: string
      /** The classes measured, in the server's order. */
      classes: string[]
      chain: ForecastCell[]
      warehouses: { warehouse: string; cells: ForecastCell[] }[]
      categories: { speedClass: string; rows: ForecastCategoryRow[] }[]
      weeks: ForecastWeek[]
    }

/** 13 weeks behind the night measured. */
export const FORECAST_WEEKS = 13

const dayOf = (stamp: string | null | undefined): string => (stamp ?? '').slice(0, 10)

const cellOf = (f: CcForecastFigures): ForecastCell => ({
  speedClass: f.speedClass,
  measured: true,
  storeItems: f.storeItems,
  error: f.error,
  bias: f.bias,
  biasWord: biasWord(f.bias),
})

const emptyCell = (speedClass: string): ForecastCell => ({ speedClass, measured: false, storeItems: null, error: null, bias: null, biasWord: 'unknown' })

const pointCell = (p: CcForecastPoint): ForecastCell => ({ speedClass: p.speedClass, measured: true, storeItems: null, error: p.error, bias: p.bias, biasWord: biasWord(p.bias) })

/** Calendar days between two `yyyy-MM-dd` days (date arithmetic on the day's numbers, no time of day involved). */
const dayNumber = (day: string): number => {
  const [y, m, d] = day.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}
const dayText = (n: number): string => new Date(n * 86_400_000).toISOString().slice(0, 10)

function distinct(values: string[]): string[] {
  return [...new Set(values)]
}

/** The section the room's answer calls for: absent, not available yet, or the figures. */
export function forecastSection(room: { forecast?: CcSupplyForecast | null }): ForecastSection {
  const f = room.forecast
  if (!f) return { state: 'absent' }
  if (f.readFailed) return { state: 'readFailed' }
  if (!f.available || !f.night) return { state: 'notYet', daysKept: f.daysKept ?? 0, daysNeeded: f.daysNeeded ?? 28, keptSince: dayOf(f.keptSince) }

  const night = dayOf(f.night)
  const classesSent = f.classes ?? []
  const classes = distinct([
    ...classesSent.map((c) => c.speedClass),
    ...(f.warehouses ?? []).map((w) => w.speedClass),
    ...(f.categories ?? []).map((c) => c.speedClass),
    ...(f.history ?? []).map((p) => p.speedClass),
  ])
  const byClass = <T extends { speedClass: string }>(rows: readonly T[], make: (row: T) => ForecastCell) =>
    classes.map((c) => {
      const row = rows.find((r) => r.speedClass === c)
      return row ? make(row) : emptyCell(c)
    })

  const warehouses = distinct((f.warehouses ?? []).map((w) => w.warehouse)).map((warehouse) => ({
    warehouse,
    cells: byClass(
      (f.warehouses ?? []).filter((w) => w.warehouse === warehouse),
      cellOf,
    ),
  }))

  const categories = classes
    .map((speedClass) => ({
      speedClass,
      rows: (f.categories ?? []).filter((c) => c.speedClass === speedClass).map((c) => ({ ...cellOf(c), category: c.category })),
    }))
    .filter((g) => g.rows.length > 0)

  const end = dayNumber(night)
  const history = (f.history ?? []).map((p) => ({ ...p, day: dayNumber(dayOf(p.night)) }))
  const weeks: ForecastWeek[] = Array.from({ length: FORECAST_WEEKS }, (_, i) => {
    const last = end - 7 * i
    const first = last - 6
    const nights = history.filter((p) => p.day >= first && p.day <= last)
    if (nights.length === 0) return { weekEnding: dayText(last), night: '', cells: [] }
    const latest = Math.max(...nights.map((p) => p.day))
    return { weekEnding: dayText(last), night: dayText(latest), cells: byClass(nights.filter((p) => p.day === latest), pointCell) }
  })

  return { state: 'ready', night, classes, chain: byClass(classesSent, cellOf), warehouses, categories, weeks }
}

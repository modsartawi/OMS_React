/**
 * The resulting-hours calendar, pure (oms 1003, BackOffice spec 4456): `StoreDutyWeb/Calendar` → weeks of day cells.
 *
 * **Coloured by roster** (the ticket's words), not by kind: the server gives each day a `colour` index into its legend
 * of rosters, and the index picks one of the five categorical chart tokens (`--chart-1..5`, defined for light and
 * dark in `global.css`), wrapping after five. -1 = no roster: no colour. The kind still shows, as a letter (T / P, and
 * W for a waiting proposal drawn by 1004's preview overlay), so two rosters of one kind stay apart and a kind stays
 * readable without colour.
 */
import { OPEN_END, type DutyCalendar, type DutyCalendarDay } from './wire'
import { stretchRange } from './week'

export const ROSTER_COLOURS = 5

/** The legend index → its chart token; -1 (or any negative) → null. */
export function rosterColour(index: number): string | null {
  if (index < 0) return null
  return `var(--chart-${(index % ROSTER_COLOURS) + 1})`
}

/** The kind letter a cell carries: blank for NORMAL. */
export function kindLetter(kindCode: string): string {
  switch (kindCode) {
    case 'TEMPORARY':
      return 'T'
    case 'PERIOD':
      return 'P'
    case 'WAITING':
      return 'W'
    default:
      return ''
  }
}

export type CellState = 'open' | 'open24' | 'closed' | 'noRoster'

export interface CalendarCell {
  date: string
  dayNo: number
  rosterId: string
  kindCode: string
  colour: string | null
  letter: string
  state: CellState
  /** Each stretch as one range string (isolate each once). */
  ranges: string[]
  today: boolean
  /** The server day, for the mini bar. */
  day: DutyCalendarDay
}

export interface LegendEntry {
  rosterId: string
  kindCode: string
  colour: string | null
  fromDate: string
  /** null = open end. */
  toDate: string | null
}

export interface CalendarGrid {
  weeks: { sunday: string; days: CalendarCell[] }[]
  legend: LegendEntry[]
}

/** `yyyy-MM-ddT00:00:00` → `yyyy-MM-dd`. */
export const dayOf = (value: string) => value.slice(0, 10)

export function cellState(day: DutyCalendarDay): CellState {
  if (day.colour < 0 || day.rosterId === '') return 'noRoster'
  if (day.open24) return 'open24'
  return day.stretches.length === 0 ? 'closed' : 'open'
}

export function calendarGrid(calendar: DutyCalendar, today: string): CalendarGrid {
  return {
    weeks: calendar.weeks.map((w) => ({
      sunday: dayOf(w.sunday),
      days: w.days.map((d) => ({
        date: dayOf(d.date),
        dayNo: d.dayNo,
        rosterId: d.rosterId,
        kindCode: d.kindCode,
        colour: rosterColour(d.colour),
        letter: kindLetter(d.kindCode),
        state: cellState(d),
        ranges: d.open24 ? [] : d.stretches.map(stretchRange),
        today: dayOf(d.date) === today,
        day: d,
      })),
    })),
    legend: calendar.rosters.map((r) => ({
      rosterId: r.rosterId,
      kindCode: r.kindCode,
      colour: rosterColour(r.colour),
      fromDate: dayOf(r.fromDate),
      toDate: dayOf(r.toDate) === OPEN_END ? null : dayOf(r.toDate),
    })),
  }
}

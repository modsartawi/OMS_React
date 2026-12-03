/**
 * The Awaiting me line's "days that change, before → after" (oms 1004, BackOffice spec 4456). The server computes
 * `changes[]` against the roster in force at the start, but its texts are English (`"closed"`, `"24 hours"`,
 * `"09:00-21:00, 22:00-02:00+1"`, `DS/DutyProposals.cs:484-510`), so they are parsed into kinds here and the screen
 * words them (`awaiting.closed`, `awaiting.open24`, a weekday from `dayNo`). A day whose before equals its after is
 * dropped. Pure.
 */
import type { DutyDayChange } from './wire'

export interface DayStretchText {
  open: string
  close: string
  /** The close falls on the next day (`+1`). */
  nextDay: boolean
}

export type DayText = { kind: 'closed' } | { kind: 'open24' } | { kind: 'hours'; stretches: DayStretchText[] }

export interface ChangedDay {
  dayNo: number
  before: DayText
  after: DayText
}

const STRETCH = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})(\+1)?$/

/** One server day text as a kind. Unreadable text falls back to `closed` only when blank; otherwise its parts that read. */
export function parseDayText(text: string): DayText {
  const s = text.trim().toLowerCase()
  if (s === '' || s === 'closed') return { kind: 'closed' }
  if (s === '24 hours') return { kind: 'open24' }
  const stretches = s
    .split(',')
    .map((part) => STRETCH.exec(part.trim()))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ open: m[1], close: m[2], nextDay: m[3] !== undefined }))
  return stretches.length === 0 ? { kind: 'closed' } : { kind: 'hours', stretches }
}

const norm = (text: string) => text.replace(/\s+/g, '').toLowerCase()

/** The weekdays that really change, Sunday first, each parsed. */
export function changedDays(changes: readonly DutyDayChange[]): ChangedDay[] {
  return changes
    .filter((c) => norm(c.before) !== norm(c.after))
    .map((c) => ({ dayNo: c.dayNo, before: parseDayText(c.before), after: parseDayText(c.after) }))
    .sort((a, b) => a.dayNo - b.dayNo)
}

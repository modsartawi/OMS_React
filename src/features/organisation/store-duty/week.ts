/**
 * The duty week, pure (oms 1003, BackOffice spec 4456). `checkWeek` mirrors the server's `DutyWeek.Check`
 * (`Sartawi.Retail.Data/Modules/Duty/Services/DutyWeek.cs`) with the server's codes, so the editor says live what a
 * save would refuse. It mirrors the SERVER, not the 4409 prototype: an overnight close has to be flagged
 * `closesNextDay` (never inferred from close ≤ open), and the weekly hours are exact, never rounded.
 *
 * Unlike the server, which throws at the first refusal, the editor lists every problem, one per day per rule, in the
 * server's order of checks. DayNo 1 = Sunday … 7 = Saturday; a weekday absent from the week = closed.
 */
import { formatRange } from '@/core/util/bidi'
import type { DutyDraftWeek, DutyStaffing } from './duty-store'
import type { DutyDay, DutyDayInput, DutyHours, DutyStretch, DutyStretchInput } from './wire'

/** The weekdays in StoreDuty numbering. */
export const DAY_NOS = [1, 2, 3, 4, 5, 6, 7] as const
/** The stretch a double-click or "Add an opening stretch" adds: two hours. */
export const NEW_STRETCH_MINUTES = 120

/**
 * Open hours of a week, computed like the server's `DutyWeek.WeeklyOpenHours`:
 * `Σ(open24 ? 1440 : Σ(endMinute − openMinute)) / 60`, exact. A stretch whose time does not parse counts nothing.
 */
export function weeklyHours(days: readonly DutyDayInput[]): number {
  let minutes = 0
  for (const d of days) {
    if (d.open24) {
      minutes += MINUTES_PER_DAY
      continue
    }
    for (const input of d.stretches) {
      const x = toStretch(input)
      if (x) minutes += x.endMinute - x.openMinute
    }
  }
  return minutes / 60
}

/** One day's open hours (the day tile's number). */
export const dayHours = (day: DutyDayInput) => weeklyHours([day])

/** A server day (checked form) → the editor's input form. */
export function dayToInput(day: DutyDay): DutyDayInput {
  return {
    dayNo: day.dayNo,
    open24: day.open24,
    stretches: day.open24
      ? []
      : day.stretches.map((x) => ({ open: hhmm(x.openMinute), close: hhmm(x.closeMinute), closesNextDay: x.closesNextDay })),
  }
}

/** A server week → all seven days in the editor's form (an absent weekday = closed, no stretch). */
export function fromServer(days: readonly DutyDay[]): DutyDayInput[] {
  return DAY_NOS.map((dayNo) => {
    const d = days.find((x) => x.dayNo === dayNo)
    return d ? dayToInput(d) : { dayNo, open24: false, stretches: [] }
  })
}

/** The editor's week → the wire's `days`: closed days are left out (both forms are accepted; this is the tidy one). */
export function toInput(days: readonly DutyDayInput[]): DutyDayInput[] {
  return days
    .filter((d) => d.open24 || d.stretches.length > 0)
    .map((d) => ({ dayNo: d.dayNo, open24: d.open24, stretches: d.open24 ? [] : d.stretches.map((x) => ({ ...x })) }))
}

export const NO_STAFFING: DutyStaffing = {
  pharmacistsDay: 0,
  hoursPerPharmacistDay: 0,
  pharmacistsFriday: 0,
  hoursPerPharmacistFriday: 0,
  overlapHours: 0,
}

/** A roster in force (`StoreDutyWeb/Hours`) → the editor's starting week; null (no roster) → a closed week. */
export function draftFromHours(hours: DutyHours | null): DutyDraftWeek {
  if (!hours) return { days: fromServer([]), staffing: { ...NO_STAFFING }, basedOnRosterId: null, hint: null }
  return {
    days: fromServer(hours.days),
    staffing: {
      pharmacistsDay: hours.pharmacistsDay,
      hoursPerPharmacistDay: hours.hoursPerPharmacistDay,
      pharmacistsFriday: hours.pharmacistsFriday,
      hoursPerPharmacistFriday: hours.hoursPerPharmacistFriday,
      overlapHours: hours.overlapHours,
    },
    basedOnRosterId: hours.rosterId,
    hint: null,
  }
}

/** The hint 1004's "Start a change from this" puts on a waiting proposal's draft (`./draft-week` WAITING_HINT). */
export const WAITING_DRAFT_HINT = 'WAITING'
/** The hint once the handover's staffing has been settled: still "from a hint", never settled again. */
export const WAITING_APPLIED_HINT = 'WAITING_APPLIED'

const noStaffing = (s: DutyStaffing) => (Object.keys(NO_STAFFING) as (keyof DutyStaffing)[]).every((k) => s[k] === 0)

/**
 * A waiting proposal carries no staffing on the wire, so its draft arrives with zero staffing: the editor keeps the
 * staffing it already holds. Applied once, at the handover: the returned draft's hint is `WAITING_APPLIED`, so a
 * staffing the user later zeroes stays zero. Returns the draft to store, or null when it is not a fresh handover.
 */
export function keepHeldStaffing(draft: DutyDraftWeek, held: DutyStaffing): DutyDraftWeek | null {
  if (draft.hint !== WAITING_DRAFT_HINT) return null
  const take = noStaffing(draft.staffing) && !noStaffing(held)
  return { ...draft, staffing: take ? { ...held } : draft.staffing, hint: WAITING_APPLIED_HINT }
}

/** The staffing a save would refuse with `DutyStaffingInvalid` (`DutyService.cs:136-141`); the counts are integers. */
export function staffingValid(s: DutyStaffing): boolean {
  const counts = [s.pharmacistsDay, s.pharmacistsFriday]
  const hours = [s.hoursPerPharmacistDay, s.hoursPerPharmacistFriday, s.overlapHours]
  return (
    [...counts, ...hours].every((n) => Number.isFinite(n) && n >= 0) &&
    counts.every((n) => Number.isInteger(n)) &&
    hours.every((n) => n <= 24)
  )
}

// ── Edits: each returns a new week, never mutates ──────────────────────────────────────────────────────────────────

const mapDay = (days: readonly DutyDayInput[], dayNo: number, f: (d: DutyDayInput) => DutyDayInput) =>
  days.map((d) => (d.dayNo === dayNo ? f(d) : d))

/** "Open 24 hours" is a mark that clears the stretches (the server refuses both together). */
export const setOpen24 = (days: readonly DutyDayInput[], dayNo: number, on: boolean) =>
  mapDay(days, dayNo, (d) => ({ ...d, open24: on, stretches: [] }))

/** Close the day: no stretch, not open 24. */
export const closeDay = (days: readonly DutyDayInput[], dayNo: number) =>
  mapDay(days, dayNo, (d) => ({ ...d, open24: false, stretches: [] }))

/** Replace one stretch. */
export const setStretch = (days: readonly DutyDayInput[], dayNo: number, index: number, stretch: DutyStretchInput) =>
  mapDay(days, dayNo, (d) => ({ ...d, stretches: d.stretches.map((x, i) => (i === index ? stretch : x)) }))

export const removeStretch = (days: readonly DutyDayInput[], dayNo: number, index: number) =>
  mapDay(days, dayNo, (d) => ({ ...d, stretches: d.stretches.filter((_, i) => i !== index) }))

/**
 * Add a two-hour stretch at `atMinute` (snapped to the quarter, clamped so it ends by 23:45 on the same day), only
 * when the day is not open 24 and holds fewer than three stretches. The live checks then speak for any overlap.
 */
export function addStretch(days: readonly DutyDayInput[], dayNo: number, atMinute: number): DutyDayInput[] {
  return mapDay(days, dayNo, (d) => {
    if (d.open24 || d.stretches.length >= MAX_STRETCHES) return d
    const open = Math.min(Math.max(0, Math.round(atMinute / QUARTER) * QUARTER), MINUTES_PER_DAY - QUARTER - NEW_STRETCH_MINUTES)
    return { ...d, stretches: [...d.stretches, { open: hhmm(open), close: hhmm(open + NEW_STRETCH_MINUTES), closesNextDay: false }] }
  })
}

/** Give each of `dayNos` the shape of `from` (the day picks, and Sunday "→ Mon–Thu"). */
export function applyShape(days: readonly DutyDayInput[], dayNos: readonly number[], from: Pick<DutyDayInput, 'open24' | 'stretches'>) {
  return days.map((d) =>
    dayNos.includes(d.dayNo) ? { dayNo: d.dayNo, open24: from.open24, stretches: from.stretches.map((x) => ({ ...x })) } : d,
  )
}

export type DayShape = Pick<DutyDayInput, 'open24' | 'stretches'>

const shapeKey = (s: DayShape) => JSON.stringify(s.open24 ? { open24: true } : s.stretches)

/**
 * The day picks' "common days": the shapes this week already uses, then a few fixed seeds, each once. The live
 * counts ("how many stores use this day today") need a door the server does not have (BackOffice follow-up
 * `StoreDutyWeb/CommonDays`), so the picks carry no count.
 */
export const SEED_SHAPES: readonly DayShape[] = [
  { open24: false, stretches: [{ open: '09:00', close: '13:00', closesNextDay: false }, { open: '16:00', close: '23:00', closesNextDay: false }] },
  { open24: false, stretches: [{ open: '08:00', close: '23:00', closesNextDay: false }] },
  { open24: false, stretches: [{ open: '16:00', close: '23:00', closesNextDay: false }] },
  { open24: false, stretches: [{ open: '09:00', close: '02:00', closesNextDay: true }] },
  { open24: true, stretches: [] },
]

export function commonShapes(week: readonly DutyDayInput[]): DayShape[] {
  const seen = new Set<string>()
  const out: DayShape[] = []
  for (const s of [...week.filter((d) => d.open24 || d.stretches.length > 0), ...SEED_SHAPES]) {
    const key = shapeKey(s)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ open24: s.open24, stretches: s.open24 ? [] : s.stretches.map((x) => ({ ...x })) })
  }
  return out
}

/** A typed stretch: a close at or before its opening is read as the next day (the flag the server needs). */
export function typedStretch(open: string, close: string): DutyStretchInput {
  const o = minuteOf(open)
  const c = minuteOf(close)
  return { open, close, closesNextDay: o !== null && c !== null && c <= o }
}

/** Two weeks hold the same hours (the editor's "changed" test). */
export function sameWeek(a: readonly DutyDayInput[], b: readonly DutyDayInput[]): boolean {
  return JSON.stringify(toInput(a)) === JSON.stringify(toInput(b))
}

export const MINUTES_PER_DAY = 1440
export const MAX_STRETCHES = 3
export const QUARTER = 15

/** The week-check codes `DutyWeek.Check` refuses with — each has a `store.refusal.<code>` key. */
export const DUTY_WEEK_CODES = [
  'DutyDayInvalid',
  'DutyTimeInvalid',
  'DutyTimeNotQuarterHour',
  'DutyOpen24WithStretches',
  'DutyTooManyStretches',
  'DutyCloseBeforeOpen',
  'DutyStretchesOverlap',
  'DutyOvernightPastNextOpening',
] as const
export type DutyWeekCode = (typeof DUTY_WEEK_CODES)[number]

export interface WeekProblem {
  dayNo: number
  code: DutyWeekCode
}

/** "HH:mm" (00:00 to 23:45) → minutes; null when it is not a time. Off-quarter times still parse. */
export function minuteOf(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value.trim())
  if (!m) return null
  const h = Number(m[1])
  const mm = Number(m[2])
  if (h > 23 || mm > 59) return null
  return h * 60 + mm
}

/** Minutes (any, wrapped into the day) → "HH:mm". */
export function hhmm(minute: number): string {
  const m = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/**
 * The next-day mark on a close (`02:00⁺¹`): part of the machine time value, like the range's dash, not copy — it is
 * isolated with the whole range.
 */
export const NEXT_DAY_MARK = '⁺¹'

/** One stretch as ONE range string, `09:00–21:00` or `20:00–02:00⁺¹`, to isolate once (`.claude/rules/bidi.md`). */
export function stretchRange(x: Pick<DutyStretch, 'openMinute' | 'closeMinute' | 'closesNextDay'>): string {
  return formatRange(hhmm(x.openMinute), hhmm(x.closeMinute) + (x.closesNextDay ? NEXT_DAY_MARK : ''))
}

/** An input stretch as one range string (as typed, when a time does not parse). */
export function rangeOf(s: DutyStretchInput): string {
  const x = toStretch(s)
  return x ? stretchRange(x) : formatRange(s.open, s.close)
}

/** The checked form of one input stretch (minutes from the opening day's midnight). */
export function toStretch(input: DutyStretchInput): DutyStretch | null {
  const open = minuteOf(input.open)
  const close = minuteOf(input.close)
  if (open === null || close === null) return null
  return { openMinute: open, closeMinute: close, closesNextDay: input.closesNextDay, endMinute: close + (input.closesNextDay ? MINUTES_PER_DAY : 0) }
}

/** Every problem `DutyWeek.Check` would refuse the week for; [] = the server will accept it. */
export function checkWeek(input: readonly DutyDayInput[]): WeekProblem[] {
  const problems: WeekProblem[] = []
  const days: DutyDay[] = []
  for (const d of input) {
    const say = (code: DutyWeekCode) => problems.push({ dayNo: d.dayNo, code })
    if (d.dayNo < 1 || d.dayNo > 7 || days.some((x) => x.dayNo === d.dayNo)) {
      say('DutyDayInvalid')
      continue
    }
    let timeProblem: DutyWeekCode | null = null
    const stretches: DutyStretch[] = []
    for (const input of d.stretches) {
      const stretch = toStretch(input)
      if (stretch === null) timeProblem ??= 'DutyTimeInvalid'
      else if (stretch.openMinute % QUARTER !== 0 || stretch.closeMinute % QUARTER !== 0) timeProblem ??= 'DutyTimeNotQuarterHour'
      else stretches.push(stretch)
    }
    if (timeProblem) {
      say(timeProblem)
      continue
    }
    if (d.open24) {
      if (stretches.length > 0) say('DutyOpen24WithStretches')
      else days.push({ dayNo: d.dayNo, open24: true, stretches: [] })
      continue
    }
    if (stretches.length === 0) continue
    if (stretches.length > MAX_STRETCHES) {
      say('DutyTooManyStretches')
      continue
    }
    if (stretches.some((x) => (x.closesNextDay ? x.closeMinute >= x.openMinute : x.closeMinute <= x.openMinute))) {
      say('DutyCloseBeforeOpen')
      continue
    }
    const ordered = [...stretches].sort((a, b) => a.openMinute - b.openMinute)
    if (ordered.some((x, i) => i > 0 && x.openMinute < ordered[i - 1].endMinute)) {
      say('DutyStretchesOverlap')
      continue
    }
    days.push({ dayNo: d.dayNo, open24: false, stretches: ordered })
  }

  const sorted = [...days].sort((a, b) => a.dayNo - b.dayNo)
  for (const day of sorted) {
    const last = day.stretches.at(-1)
    if (!last || !last.closesNextDay) continue
    const next = sorted.find((x) => x.dayNo === (day.dayNo % 7) + 1)
    if (!next) continue
    const firstOpening = next.open24 ? 0 : next.stretches[0].openMinute
    if (last.closeMinute > firstOpening) problems.push({ dayNo: day.dayNo, code: 'DutyOvernightPastNextOpening' })
  }
  return problems
}

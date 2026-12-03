import type { DutyCalendar, DutyCalendarDay, DutyCalendarRoster, DutyWaitingProposal } from './wire'

/**
 * "Show waiting proposals as if approved" (oms 1004, proof `PreviewToggle_OverlaysWaiting`). Screen-side only: each
 * waiting proposal is drawn over the calendar days it covers by the server's rule — **the roster that started latest
 * applies** — with the prototype's tie-breaks: on the same start the shorter span wins, then the waiting one (it would
 * be approved last). 1003's `ResultingHours` calls this when `duty-store.previewWaiting` is set. Pure.
 *
 * Each waiting proposal that wins a day joins the legend with `sourceCode: WAITING_SOURCE` and the next colour index,
 * and its days point at it (`rosterId` = the proposal id), so the calendar draws it dashed and lettered W. A weekday the
 * proposal leaves out is closed.
 */

/** The legend `sourceCode` of a waiting proposal drawn by the preview. */
export const WAITING_SOURCE = 'WAITING'

const day10 = (s: string) => s.slice(0, 10)

/** Days between two yyyy-MM-dd (the span used for the tie-break). */
const spanDays = (from: string, to: string) => (Date.parse(day10(to)) - Date.parse(day10(from))) / 86_400_000

interface Contender {
  from: string
  to: string
  /** 0 = in force, 1 = waiting: a waiting proposal wins a full tie. */
  waiting: number
  proposal: DutyWaitingProposal | null
}

/** Whether `a` applies over `b`: later start, then shorter span, then waiting. */
function beats(a: Contender, b: Contender): boolean {
  if (a.from !== b.from) return a.from > b.from
  const sa = spanDays(a.from, a.to)
  const sb = spanDays(b.from, b.to)
  if (sa !== sb) return sa < sb
  return a.waiting > b.waiting
}

export function previewOverlay(calendar: DutyCalendar, waiting: readonly DutyWaitingProposal[]): DutyCalendar {
  if (waiting.length === 0) return calendar
  const legend = new Map(calendar.rosters.map((r) => [r.rosterId, r]))
  const added: DutyCalendarRoster[] = []
  const colourOf = new Map<string, number>()

  const legendIndex = (p: DutyWaitingProposal): number => {
    const known = colourOf.get(p.proposalId)
    if (known !== undefined) return known
    const colour = calendar.rosters.length + added.length
    added.push({ rosterId: p.proposalId, kindCode: p.kindCode, sourceCode: WAITING_SOURCE, fromDate: p.fromDate, toDate: p.toDate, colour })
    colourOf.set(p.proposalId, colour)
    return colour
  }

  const overlayDay = (d: DutyCalendarDay): DutyCalendarDay => {
    const date = day10(d.date)
    const inForce = d.rosterId === '' ? undefined : legend.get(d.rosterId)
    let best: Contender | null = inForce
      ? { from: day10(inForce.fromDate), to: day10(inForce.toDate), waiting: 0, proposal: null }
      : null
    for (const p of waiting) {
      const from = day10(p.fromDate)
      const to = day10(p.toDate)
      if (date < from || date > to) continue
      const c: Contender = { from, to, waiting: 1, proposal: p }
      if (best === null || beats(c, best)) best = c
    }
    const p = best?.proposal
    if (!p) return d
    const week = p.days.find((w) => w.dayNo === d.dayNo)
    return {
      ...d,
      rosterId: p.proposalId,
      kindCode: p.kindCode,
      colour: legendIndex(p),
      open24: week?.open24 ?? false,
      stretches: week?.stretches ?? [],
    }
  }

  const weeks = calendar.weeks.map((w) => ({ ...w, days: w.days.map(overlayDay) }))
  return { ...calendar, weeks, rosters: [...calendar.rosters, ...added] }
}

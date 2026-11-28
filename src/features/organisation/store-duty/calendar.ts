/**
 * The Calendar tab's derivations (oms 1005, BackOffice spec 4456). Pure.
 *
 * Server gaps: no door lists the countries or a country's period kinds. Both are read off `Periods/Year` (this year and
 * the next), so a kind that has no period in either year cannot be offered until `GET Periods/Kinds?country=` exists.
 */
import { dayOf } from './year-strip'
import type { DutyYearPeriod } from './wire'

export function countriesOf(periods: readonly DutyYearPeriod[]): string[] {
  return [...new Set(periods.map((p) => p.countryCode.trim()).filter(Boolean))]
}

export interface DerivedKind {
  kindId: string
  countryCode: string
  kindCode: string
  nameEn: string
  nameAr: string
  mustConfirm: boolean
}

export function kindsOf(periods: readonly DutyYearPeriod[], country: string): DerivedKind[] {
  const byId = new Map<string, DerivedKind>()
  for (const p of periods) {
    if (p.countryCode.trim() !== country || byId.has(p.kindId)) continue
    byId.set(p.kindId, {
      kindId: p.kindId,
      countryCode: country,
      kindCode: p.kindCode,
      nameEn: p.nameEn,
      nameAr: p.nameAr,
      mustConfirm: p.mustConfirm,
    })
  }
  return [...byId.values()].sort((a, b) => a.nameEn.localeCompare(b.nameEn))
}

/** `Periods/SetDates` types the dates once; after that only `Periods/MoveDates` (`DutyPeriodDatesAlreadySet`). */
export const datesAction = (p: DutyYearPeriod): 'set' | 'move' => (dayOf(p.fromDate) ? 'move' : 'set')

export function datesPrefill(p: DutyYearPeriod): { from: string; to: string } {
  const typed = dayOf(p.fromDate)
  return typed
    ? { from: typed, to: dayOf(p.toDate) ?? typed }
    : { from: dayOf(p.hintFromDate) ?? '', to: dayOf(p.hintToDate) ?? '' }
}

export type DatesProblem = 'missing' | 'reversed'

export function datesProblem(from: string, to: string): DatesProblem | null {
  if (!dayOf(from) || !dayOf(to)) return 'missing'
  return to < from ? 'reversed' : null
}

/** Past = typed dates that ended before today; a computed-only period is never greyed. */
export function isPast(p: DutyYearPeriod, today: string): boolean {
  const to = dayOf(p.toDate)
  return dayOf(p.fromDate) !== null && to !== null && to < today
}

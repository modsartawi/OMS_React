/**
 * The Calendar tab's derivations (oms 1005, BackOffice spec 4456). No door lists countries or period kinds, so both
 * come from the `Periods/Year` answers; the dates dialog checks both dates and last-not-before-first.
 */
import { describe, expect, it } from 'vitest'
import { countriesOf, datesAction, datesPrefill, datesProblem, isPast, kindsOf } from './calendar'
import type { DutyYearPeriod } from './wire'

const period = (over: Partial<DutyYearPeriod>): DutyYearPeriod => ({
  periodId: 'p1',
  kindId: 'k1',
  kindCode: 'RAMADAN',
  countryCode: 'KSA',
  nameEn: 'Ramadan',
  nameAr: 'رمضان',
  mustConfirm: true,
  year: 2026,
  fromDate: null,
  toDate: null,
  hintFromDate: null,
  hintToDate: null,
  dashed: true,
  approved: 0,
  waiting: 0,
  notYet: 0,
  ...over,
})

describe('the Calendar tab derives what no door lists', () => {
  it('countries: distinct, trimmed, in first-seen order', () => {
    expect(countriesOf([period({}), period({ countryCode: 'BAHRAIN ' }), period({ countryCode: 'KSA' })])).toEqual([
      'KSA',
      'BAHRAIN',
    ])
  })

  it('period kinds of one country: one per kindId across both years, by English name', () => {
    const kinds = kindsOf(
      [
        period({ kindId: 'k2', kindCode: 'SUMMER', nameEn: 'Summer', nameAr: 'الصيف', mustConfirm: false }),
        period({ periodId: 'p2', year: 2027 }),
        period({ kindId: 'k3', countryCode: 'BAHRAIN' }),
      ],
      'KSA',
    )
    expect(kinds.map((k) => [k.kindId, k.kindCode, k.mustConfirm])).toEqual([
      ['k1', 'RAMADAN', true],
      ['k2', 'SUMMER', false],
    ])
  })
})

describe('the dates dialog', () => {
  it('Set the first time, Move once dates are typed', () => {
    expect(datesAction(period({}))).toBe('set')
    expect(datesAction(period({ fromDate: '0001-01-01T00:00:00' }))).toBe('set')
    expect(datesAction(period({ fromDate: '2026-02-18T00:00:00', toDate: '2026-03-19T00:00:00' }))).toBe('move')
  })

  it('prefills from the typed dates, else the computed hint', () => {
    expect(datesPrefill(period({ hintFromDate: '2026-02-18T00:00:00', hintToDate: '2026-03-19T00:00:00' }))).toEqual({
      from: '2026-02-18',
      to: '2026-03-19',
    })
    expect(datesPrefill(period({ fromDate: '2026-02-17', toDate: '2026-03-18', hintFromDate: '2026-02-18' }))).toEqual({
      from: '2026-02-17',
      to: '2026-03-18',
    })
    expect(datesPrefill(period({}))).toEqual({ from: '', to: '' })
  })

  it('both dates are needed and the last day is not before the first; one day is fine', () => {
    expect(datesProblem('', '2026-03-19')).toBe('missing')
    expect(datesProblem('2026-03-19', '2026-03-18')).toBe('reversed')
    expect(datesProblem('2026-03-19', '2026-03-19')).toBeNull()
  })

  it('a period whose last day is before today is past', () => {
    expect(isPast(period({ fromDate: '2026-02-01', toDate: '2026-02-10' }), '2026-02-11')).toBe(true)
    expect(isPast(period({ fromDate: '2026-02-01', toDate: '2026-02-10' }), '2026-02-10')).toBe(false)
    expect(isPast(period({ hintToDate: '2026-01-01' }), '2026-02-11')).toBe(false)
  })
})

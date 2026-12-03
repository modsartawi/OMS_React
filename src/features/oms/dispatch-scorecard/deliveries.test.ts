import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/core/api'
import type { DispatchDeliveryRow } from '@/core/models/dispatch-scorecard'
import { dispatchScorecardApi } from './api'
import {
  DELIVERY_COLUMNS,
  NOT_COMPETED_REASONS,
  afterTakeText,
  failedTakeText,
  hourCellParts,
  outcomeText,
  runnerUpGapText,
  secondsText,
  yesNoText,
} from './deliveries'
import { DEFAULT_FILTERS, deliveriesQuery, filtersFromParams, filtersToParams } from './range'

const read = (lng: string) => JSON.parse(readFileSync(`src/locales/${lng}/dispatch-scorecard.json`, 'utf8'))

/** `t` over the real locale file: a key's words, or the key itself when the file lacks it. */
function tOf(lng: string) {
  const ns = read(lng)
  return (key: string): string => {
    const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], ns)
    return typeof value === 'string' ? value : key
  }
}

/** `tOf` that also fills `{{name}}` params, as i18next does. */
function tiOf(lng: string) {
  const t = tOf(lng)
  return (key: string, options?: Record<string, unknown>): string =>
    t(key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(options?.[name] ?? ''))
}

const row = (over: Partial<DispatchDeliveryRow>): DispatchDeliveryRow =>
  ({
    calloutId: 'C1',
    deliveryNumber: '0080067773',
    orderNumber: '1000123',
    deliveryType: 'QC',
    channel: 'HYBR',
    customerCityCode: 'RUH',
    customerCity: 'Riyadh',
    orderValue: 120.5,
    otoCourier: '',
    outcome: 'Taken',
    notCompetedReason: '',
    openedAt: '2026-11-20T14:02:00',
    endedAt: '2026-11-20T14:02:40',
    secondsToTake: 40,
    secondsToFirstAnswer: 31.5,
    winnerSeconds: 28.25,
    runnerUpGapSeconds: null,
    nearMiss: false,
    awardedParty: 'P001',
    fallbackParty: '',
    offeredStores: ['P001', 'P002'],
    afterTakeOutcome: '',
    failedTake: false,
    ...over,
  }) as DispatchDeliveryRow

describe('deliveries columns and outcome labels', () => {
  const en = tOf('en')

  it('the grid lists identity, outcome, timing, winner, after the take and journey, in that order', () => {
    expect(DELIVERY_COLUMNS).toEqual([
      'deliveryNumber',
      'orderNumber',
      'openedAt',
      'deliveryType',
      'channel',
      'customerCity',
      'orderValue',
      'outcome',
      'secondsToTake',
      'secondsToFirstAnswer',
      'winnerSeconds',
      'runnerUpGapSeconds',
      'winner',
      'takenByStaff',
      'fallbackParty',
      'winnerKm',
      'nearestWon',
      'afterTakeOutcome',
      'failedTake',
      'otoCourier',
      'deliveredAt',
      'promiseKept',
    ])
  })

  it('🚩 each outcome reads as the board and the workbook word it: Taken / Fell back / Not competed / Withdrawn / Open', () => {
    expect(['Taken', 'FellBack', 'Withdrawn', 'Open'].map((outcome) => outcomeText(row({ outcome }), en))).toEqual([
      'Taken',
      'Fell back',
      'Withdrawn',
      'Open',
    ])
  })

  it('🚩 a not-competed row carries its reason, in words', () => {
    expect(outcomeText(row({ outcome: 'NotCompeted', notCompetedReason: 'OneCandidate' }), en)).toBe(
      'Not competed · Only one store in reach',
    )
    expect(outcomeText(row({ outcome: 'NotCompeted', notCompetedReason: 'CoverageEmpty' }), en)).toBe(
      'Not competed · OTO listed no stores for this address',
    )
  })

  it('a reason or an outcome the screen does not know reads as sent, never dropped; no reason reads the outcome alone', () => {
    expect(outcomeText(row({ outcome: 'NotCompeted', notCompetedReason: 'SomethingNew' }), en)).toBe('Not competed · SomethingNew')
    expect(outcomeText(row({ outcome: 'NotCompeted', notCompetedReason: '' }), en)).toBe('Not competed')
    expect(outcomeText(row({ outcome: 'Parked' }), en)).toBe('Parked')
  })

  it.each(['en', 'ar'])('%s: every outcome and every one of the eight not-competed reasons has its words', (lng) => {
    const ns = read(lng)
    for (const o of ['Taken', 'FellBack', 'NotCompeted', 'Withdrawn', 'Open']) expect(ns.deliveries.outcome[o], o).toBeTruthy()
    expect(NOT_COMPETED_REASONS).toHaveLength(8)
    for (const r of NOT_COMPETED_REASONS) expect(ns.deliveries.notCompetedReason[r], r).toBeTruthy()
  })

  it('the Arabic words are the workbook’s (the BackOffice file says the same thing as the screen)', () => {
    const ar = tOf('ar')
    expect(['Taken', 'FellBack', 'NotCompeted', 'Withdrawn', 'Open'].map((outcome) => outcomeText(row({ outcome }), ar))).toEqual([
      'مأخوذة',
      'آلت إلى الاحتياطي',
      'لم تُطرح',
      'مسحوبة',
      'مطروحة',
    ])
    expect(outcomeText(row({ outcome: 'NotCompeted', notCompetedReason: 'NoGps' }), ar)).toBe('لم تُطرح · العنوان بلا موقع')
  })

  it('🚩 a seconds figure that does not apply is blank — never 0, never a dash', () => {
    expect(secondsText(null)).toBe('')
    expect(secondsText(undefined)).toBe('')
    expect(secondsText(0)).toBe('0 s')
    expect(secondsText(42.4)).toBe('42 s')
    expect(secondsText(125.6)).toBe('2:06')
  })

  it('the after-take outcome reuses the scorecard’s own words; nothing after the take is blank', () => {
    expect(afterTakeText(row({ afterTakeOutcome: 'CourierBlamedStore' }), en)).toBe('Courier cancelled, naming the store')
    expect(afterTakeText(row({ afterTakeOutcome: '' }), en)).toBe('')
  })

  it('a Y/N that cannot be told is blank', () => {
    expect(yesNoText(true, en)).toBe('Yes')
    expect(yesNoText(false, en)).toBe('No')
    expect(yesNoText(null, en)).toBe('')
  })

  it('a best or worst hour reads its day, its hour and its take rate', () => {
    expect(
      hourCellParts(
        {
          weekday: 0,
          weekdayName: 'Sunday',
          hour: 9,
          takeRate: 0.8125,
          medianSecondsToTake: 33,
        } as never,
        en,
      ),
    ).toEqual({ day: 'Sun', hourRate: '09:00 · 81.3%' })
  })

  it('🚩 the hour line never glues the hour and the rate in the locale (one pair, isolated once)', () => {
    for (const lng of ['en', 'ar']) {
      const template: string = read(lng).deliveries.summary.hour
      expect(template).not.toContain('·')
      expect(template).toContain('{{hourRate}}')
    }
  })

  it('🚩 Failed take is blank on a row that was never taken', () => {
    expect(failedTakeText(row({ outcome: 'FellBack', failedTake: false }), en)).toBe('')
    expect(failedTakeText(row({ outcome: 'NotCompeted', failedTake: false }), en)).toBe('')
    expect(failedTakeText(row({ outcome: 'Withdrawn', failedTake: false }), en)).toBe('')
  })

  it('Failed take reads Yes / No on a taken row, or on one with an after-take outcome', () => {
    expect(failedTakeText(row({ outcome: 'Taken', failedTake: false }), en)).toBe('No')
    expect(failedTakeText(row({ outcome: 'Taken', failedTake: true }), en)).toBe('Yes')
    expect(failedTakeText(row({ outcome: 'Withdrawn', afterTakeOutcome: 'StoreCancelled', failedTake: true } as never), en)).toBe('Yes')
  })

  it('the runner-up gap carries a near miss through its own locale template', () => {
    expect(runnerUpGapText(row({ runnerUpGapSeconds: 8, nearMiss: true }), tiOf('en'))).toBe('8 s (near miss)')
    expect(runnerUpGapText(row({ runnerUpGapSeconds: 8, nearMiss: true }), tiOf('ar'))).toBe('8 s (سباق متقارب)')
    expect(runnerUpGapText(row({ runnerUpGapSeconds: 30, nearMiss: false }), tiOf('en'))).toBe('30 s')
    expect(runnerUpGapText(row({ runnerUpGapSeconds: null, nearMiss: true }), tiOf('en'))).toBe('')
  })
})

describe('the deliveries query', () => {
  it('the Deliveries tab keeps its own customer city in the URL, apart from the store city', () => {
    const qs = 'tab=deliveries&from=2026-11-01&to=2026-11-30&type=QC&channel=HYBR&customerCity=Al%20Khobar&store=P001'
    const filters = filtersFromParams(new URLSearchParams(qs))
    expect(filters.tab).toBe('deliveries')
    expect(filters.customerCity).toBe('Al Khobar')
    expect(filters.city).toBe('')
    expect(filtersToParams(filters).toString()).toBe(qs.replace('%20', '+'))
  })

  it('🚩 sends the customer city as `city`, and never the store city or the region (no region on this tab)', () => {
    const filters = {
      ...DEFAULT_FILTERS,
      tab: 'deliveries' as const,
      city: 'Jeddah',
      region: 'West',
      customerCity: 'RUH',
      channel: 'CMRC',
    }
    expect(deliveriesQuery(filters, { from: '2026-11-01', to: '2026-11-30' })).toEqual({
      from: '2026-11-01',
      to: '2026-11-30',
      type: '',
      channel: 'CMRC',
      city: 'RUH',
      store: '',
    })
  })
})

describe('the export carries the grid’s filters', () => {
  afterEach(() => vi.restoreAllMocks())

  it('🚩 the same from/to/type/channel/city/store go to the grid and to the export', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      asOf: '2026-12-03T10:00:00',
      from: '2026-11-01',
      to: '2026-11-30',
      rows: [],
    })
    const blob = vi.spyOn(api, 'blob').mockResolvedValue({
      blob: new Blob(['x']),
      filename: 'dispatch-deliveries_2026-11-01_2026-11-30.xlsx',
    })
    const filters = {
      ...DEFAULT_FILTERS,
      tab: 'deliveries' as const,
      type: 'QC',
      channel: 'HYBR',
      customerCity: 'Al Khobar',
      store: 'P001',
    }
    const query = deliveriesQuery(filters, {
      from: '2026-11-01',
      to: '2026-11-30',
    })

    await dispatchScorecardApi.deliveries(query)
    const file = await dispatchScorecardApi.deliveriesExport(query)

    const sent = {
      from: '2026-11-01',
      to: '2026-11-30',
      type: 'QC',
      channel: 'HYBR',
      city: 'Al Khobar',
      store: 'P001',
    }
    expect(get).toHaveBeenCalledWith('DispatchScorecard/Deliveries', sent)
    expect(blob).toHaveBeenCalledWith('DispatchScorecard/Deliveries/Export', sent)
    expect(get.mock.calls[0][1]).toEqual(blob.mock.calls[0][1])
    expect(file.filename).toBe('dispatch-deliveries_2026-11-01_2026-11-30.xlsx')
  })

  it('a bare answer reads as an empty grid and an empty summary, not a crash', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(null)
    const result = await dispatchScorecardApi.deliveries({
      from: '2026-11-01',
      to: '2026-11-30',
      type: '',
      channel: '',
      city: '',
      store: '',
    })
    expect(result.rows).toEqual([])
    expect(result.summary).toBeNull()
    expect(result.from).toBe('2026-11-01')
  })
})

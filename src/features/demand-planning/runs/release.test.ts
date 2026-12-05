import { describe, expect, it } from 'vitest'
import { OUTCOMES, REASONS } from '@/core/models/demand-planning'
import { daysBefore, percent, reasonCounts, reasonKey, releaseBlock, showsRelease } from './runs'

const run = { orderKind: 'regular', status: 'done' } as const
const shadow = { mode: 'Shadow', released: false }

describe('release — when it can be pressed (oms 1020)', () => {
  it('a regular, finished run of a switched-on warehouse with a wave code', () => {
    expect(releaseBlock({ run, release: shadow, waveCode: ' W-49_a ' })).toBeNull()
  })

  it.each([
    [{ ...run, orderKind: 'direct' }, shadow, 'W1', 'direct'],
    [run, { mode: 'Off', released: false }, 'W1', 'off'],
    [run, undefined, 'W1', 'off'],
    [run, { mode: 'On', released: true }, 'W1', 'released'],
    [{ ...run, status: 'running' }, shadow, 'W1', 'running'],
    [run, shadow, '', 'wave'],
    [run, shadow, 'W 49', 'wave'],
    [run, shadow, 'W'.repeat(21), 'wave'],
  ] as const)('%o %o %s -> %s', (r, release, waveCode, block) => {
    expect(releaseBlock({ run: r, release, waveCode })).toBe(block)
  })

  it('a warehouse that is Off shows no Release, unless the run was released before the switch went off', () => {
    expect(showsRelease(run, { mode: 'Off', released: false })).toBe(false)
    expect(showsRelease(run, undefined)).toBe(false)
    expect(showsRelease({ orderKind: 'direct' }, shadow)).toBe(false)
    expect(showsRelease(run, shadow)).toBe(true)
    expect(showsRelease(run, { mode: 'Off', released: true })).toBe(true)
    expect(showsRelease(run, { mode: '', released: false })).toBe(false)
  })
})

describe('release — reasons', () => {
  it('most lines first, then the server order; zeros dropped', () => {
    expect(
      reasonCounts({
        Blocked: 2,
        OnExcludedList: 5,
        NoStockAnywhere: 2,
        ZeroedByPercentage: 0,
      }),
    ).toEqual([
      { reason: 'OnExcludedList', lines: 5 },
      { reason: 'NoStockAnywhere', lines: 2 },
      { reason: 'Blocked', lines: 2 },
    ])
  })

  it('every known reason has its own key; others fall back', () => {
    for (const r of REASONS) expect(reasonKey(r)).toBe(`reason.${r}`)
    expect(reasonKey('Whatever')).toBe('reason.other')
    expect(reasonKey('')).toBe('reason.none')
  })

  it('oms 1036: the reasons of spec 4716 (the priority’s TakenBy*, the push guards) and the Skipped outcome have their own keys', () => {
    for (const r of ['TakenByUrgent', 'TakenByOpening', 'TakenByRegular', 'TakenByPush', 'PushBlocked', 'PushCoverAboveCeiling', 'PushShelfMaximum'])
      expect(reasonKey(r)).toBe(`reason.${r}`)
    expect(OUTCOMES).toContain('Skipped')
  })

  it('oms 1052 (BackOffice 4808): a push or an opening line skipped because the store-item is on the dead-stock list has its own key', () => {
    expect(reasonKey('PushDeadStock')).toBe('reason.PushDeadStock')
  })

  it('shares and days', () => {
    expect(percent(0.875)).toBe('87.5')
    expect(percent(1)).toBe('100')
    expect(daysBefore(2, new Date(2026, 2, 1, 1, 0))).toBe('2026-02-27')
  })
})

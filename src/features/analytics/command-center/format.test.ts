/**
 * Review of oms 1016/1017 (i18n-zero-literal): the command center's one set of figure helpers — the unit words ("SAR",
 * "pts", the percent sign, "min") come from the locale, so the Arabic page says them in Arabic. One helper per unit: the
 * cluster-fit blocks use these too.
 */
import { describe, expect, it } from 'vitest'
import i18n from '@/core/i18n'
import { minutes, percent, points, sar } from './format'
import { NS } from './lang'

const en = i18n.getFixedT('en', NS)
const ar = i18n.getFixedT('ar', NS)

describe('the figure helpers speak the page language', () => {
  it('money, shares, points and minutes take their unit words from the locale', () => {
    expect(sar(1240000, en)).toBe('SAR 1,240,000')
    expect(sar(61.4, en, 2)).toBe('SAR 61.40')
    expect(sar(1240000, ar)).toBe('1,240,000 ريال')
    expect(percent(0.914, en)).toBe('91.4%')
    expect(points(0.034, en)).toBe('+3.4 pts')
    expect(points(-0.034, ar)).toBe('-3.4 نقطة')
    expect(minutes(42, en)).toBe('42 min')
    expect(minutes(42, ar)).toBe('42 دقيقة')
    // No figure, no words.
    expect(sar(null, en)).toBe('')
    expect(percent(undefined, en)).toBe('')
    expect(points(Number.NaN, en)).toBe('')
  })
})

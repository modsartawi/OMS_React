/**
 * Spec 4695 production walk (2026-12-04): the mirror stores every discount NEGATIVE (a promotion discount of 8.95 is
 * -8.95, so are the line discounts and the coupons), and the console printed a deduction as '-' + the value: `--8.95`.
 * A deduction prints ONE minus and the absolute value, whatever sign the door sends; a zero prints with no sign.
 */
import { describe, expect, it } from 'vitest'
import { consoleAnswer, fixture } from './__fixtures__/door'
import { readConsole } from './wire'
import { deductionText } from './words'

describe('a deduction prints one minus, whatever the sign the door sends', () => {
  it('the mirror sends it negative: one minus, never two', () => {
    expect(deductionText(-8.95, 'SAR')).toBe('-8.95')
    expect(deductionText(-1.235, 'BHD')).toBe('-1.235')
  })

  it('a positive deduction reads the same', () => {
    expect(deductionText(8.95, 'SAR')).toBe('-8.95')
  })

  it('a zero deduction has no sign', () => {
    expect(deductionText(0, 'SAR')).toBe('0.00')
    expect(deductionText(-0, 'SAR')).toBe('0.00')
  })
})

describe('the door fixture carries discounts as the real door does: negative', () => {
  const a = readConsole(consoleAnswer(fixture('A')))

  it('the header, every line and the coupons', () => {
    expect(a.header.promotionDiscount).toBeLessThan(0)
    expect(a.header.salesDiscount).toBeLessThan(0)
    expect(a.header.promotionCouponDiscount).toBeLessThan(0)
    for (const l of a.lines) {
      expect(l.salesDiscount).toBeLessThanOrEqual(0)
      expect(l.promotionDiscount).toBeLessThanOrEqual(0)
      expect(l.promotionCouponDiscount).toBeLessThanOrEqual(0)
    }
    expect(a.coupons.map((c) => c.discount)).toEqual([-15])
  })

  it('so the header still adds up: gross + the (negative) discounts = net', () => {
    const h = a.header
    expect(Math.round((h.grossValue + h.salesDiscount + h.promotionDiscount + h.promotionCouponDiscount) * 1000) / 1000).toBe(h.netValue)
  })
})

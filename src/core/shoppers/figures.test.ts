/**
 * oms 1059 (BackOffice spec 4952): how a shopper count is shown — a count, "fewer than N" in words, or nothing when the
 * server withheld it — and the server's words picked in the page language.
 */
import { describe, expect, it } from 'vitest'
import '@/core/i18n'
import { stripIsolates } from '@/core/util/bidi'
import { FSI, PDI } from '@/core/util/bidi'
import { countShown, countText, definitionIn, groupNameIn, sarText, shopperT, windowText } from './figures'

describe('a shopper count', () => {
  it('is the count when the server sent one, 0 included', () => {
    expect(countShown({ members: 1240, fewerThan: null, withheld: false })).toEqual({ kind: 'count', value: 1240 })
    expect(countShown({ members: 0, withheld: false })).toEqual({ kind: 'count', value: 0 })
  })

  it('is "fewer than" the minimum when the server hid it under the minimum', () => {
    expect(countShown({ members: null, fewerThan: 20, withheld: false })).toEqual({ kind: 'fewer', below: 20 })
  })

  it('is nothing when the server withheld it (never "fewer than": it is not under the minimum)', () => {
    expect(countShown({ members: null, fewerThan: null, withheld: true })).toEqual({ kind: 'withheld' })
    expect(countShown({ members: null })).toEqual({ kind: 'withheld' })
  })

  it('"fewer than 20" is words in both languages, never a bare number', () => {
    const en = stripIsolates(countText({ members: null, fewerThan: 20, withheld: false }, shopperT('en')))
    const ar = stripIsolates(countText({ members: null, fewerThan: 20, withheld: false }, shopperT('ar')))
    expect(en).toBe('Fewer than 20')
    expect(ar).toMatch(/[؀-ۿ]/)
    expect(ar).toContain('20')
    expect(countText({ members: 1240, withheld: false }, shopperT('en'))).toBe('1,240')
    expect(countText({ members: null, withheld: true }, shopperT('en'))).toBe('')
  })
})

describe("the server's words", () => {
  const definitions = [{ term: 'member', en: 'A loyalty number.', ar: 'رقم ولاء.' }]

  it('a definition in the page language, empty when the server sent none', () => {
    expect(definitionIn(definitions, 'member', 'en')).toBe('A loyalty number.')
    expect(definitionIn(definitions, 'member', 'ar')).toBe('رقم ولاء.')
    expect(definitionIn(definitions, 'window', 'en')).toBe('')
  })

  it("a group's name in the page language, falling back to the other, then to its code", () => {
    expect(groupNameIn({ group: 'one_time', en: 'One-time', ar: 'مرة واحدة' }, 'ar')).toBe('مرة واحدة')
    expect(groupNameIn({ group: 'one_time', en: 'One-time', ar: '' }, 'ar')).toBe('One-time')
    expect(groupNameIn({ group: 'one_time', en: '', ar: '' }, 'en')).toBe('one_time')
  })
})

describe('money and the window', () => {
  it('money is a sentence with its number isolated, the unit word on the language side', () => {
    expect(sarText(1240000, shopperT('ar'))).toBe(`${FSI}1,240,000${PDI} ريال`)
    expect(stripIsolates(sarText(1240000, shopperT('en')))).toBe('SAR 1,240,000')
    expect(sarText(null, shopperT('en'))).toBe('')
  })

  it('the window leaves out "data as of" when the server sent no date', () => {
    const w = { windowFrom: '2026-01-01', windowTo: '2026-11-30' }
    expect(stripIsolates(windowText({ ...w, asOf: '2026-12-07' }, shopperT('en')))).toBe('From 2026-01-01 to 2026-11-30, data as of 2026-12-07')
    expect(stripIsolates(windowText({ ...w, asOf: '' }, shopperT('en')))).toBe('From 2026-01-01 to 2026-11-30')
  })
})

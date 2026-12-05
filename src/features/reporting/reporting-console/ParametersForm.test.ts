import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { ITEM_COMPARE } from './console-fixtures'
import { emptyForm, type FormState } from './console-model'
import ParametersForm from './ParametersForm'
import { drawConsole } from './test-render'

// Ticket 4830 (spec 4822 "The form"): the Parameters card is generated from the report's schema — a date range, code
// lists showing "(all)" when empty, a flag, a choice, the forced flag drawn checked, disabled, locked with its reason,
// the constants read-only under "Fixed in this report", and the caller's waiting count.

const draw = (form: FormState = emptyForm(ITEM_COMPARE), lng: 'en' | 'ar' = 'en') =>
  drawConsole(createElement(ParametersForm, { definition: ITEM_COMPARE, form, onChange: () => {} }), lng)

/** The markup of one parameter's block: from its `data-param` to the next block (or the constants). */
function block(html: string, key: string): string {
  const start = html.indexOf(`data-param="${key}"`)
  expect(start, `parameter ${key}`).toBeGreaterThanOrEqual(0)
  const rest = html.slice(start + 1)
  const ends = [rest.indexOf('data-param="'), rest.indexOf('data-constants'), rest.indexOf('data-waiting')].filter((i) => i >= 0)
  return rest.slice(0, ends.length ? Math.min(...ends) : undefined)
}

describe('the generated Parameters form', () => {
  const html = draw()

  it('draws every editable parameter in declared order, each by its kind', () => {
    const order = [...html.matchAll(/data-param="([^"]+)"/g)].map((m) => m[1])
    expect(order).toEqual(['period', 'stores', 'items', 'differentOnly', 'source'])
    expect(block(html, 'period')).toMatch(/data-kind="dateRange"/)
    expect(block(html, 'period').match(/type="date"/g)).toHaveLength(2)
    expect(block(html, 'stores')).toMatch(/<textarea/)
    expect(block(html, 'source')).toMatch(/<select/)
    expect(block(html, 'source')).toMatch(/<option value="SAP"/)
  })

  it('🔑 an empty list says "(all)"; a filled one counts its codes', () => {
    expect(block(html, 'stores')).toMatch(/data-list-count="all"[^>]*>\(all\)/)
    const filled = draw({ ...emptyForm(ITEM_COMPARE), lists: { stores: 'S001\nS002\nS001', items: '' } })
    expect(block(filled, 'stores')).toMatch(/data-list-count="2"[^>]*>2 codes/)
  })

  it('🔑 the forced flag is drawn checked, disabled, with a lock and its reason', () => {
    const flag = block(html, 'differentOnly')
    expect(flag).toMatch(/data-forced="true"/)
    const box = /<input[^>]*type="checkbox"[^>]*>/.exec(flag)?.[0] ?? ''
    expect(box).toContain('checked=""')
    expect(box).toContain('disabled=""')
    expect(flag).toMatch(/data-lock/)
    expect(flag).toContain('No store or item list: every item by day is millions of rows.')
  })

  it('the flag is free again once a list is given', () => {
    const flag = block(draw({ ...emptyForm(ITEM_COMPARE), lists: { stores: 'S001', items: '' } }), 'differentOnly')
    expect(flag).not.toMatch(/data-forced="true"/)
    expect(flag).not.toMatch(/disabled=""/)
    expect(flag).not.toMatch(/data-lock/)
  })

  it('an optional choice offers "(all)" as its empty value', () => {
    expect(block(html, 'source')).toMatch(/<option value=""[^>]*>\(all\)<\/option>/)
  })

  it('the constants sit read-only in "Fixed in this report"', () => {
    const fixed = /<section[^>]*data-constants[^>]*>(.*?)<\/section>/s.exec(html)
    expect(fixed).not.toBeNull()
    expect(fixed![1]).toContain('Fixed in this report')
    expect(fixed![1]).toContain('Movement types')
    expect(fixed![1]).toContain('251, 252')
    expect(fixed![1]).not.toMatch(/<input|<textarea|<select/)
  })

  it('shows the waiting count', () => {
    expect(html).toMatch(/data-waiting[^>]*>You have 1 run waiting \(at most 3\)/)
  })

  it('speaks Arabic: labels from the definition, the form copy through t()', () => {
    const arabic = draw(emptyForm(ITEM_COMPARE), 'ar')
    expect(arabic).toContain('الفترة')
    expect(arabic).toContain('بدون قائمة فروع أو أصناف يكون التقرير ملايين الصفوف.')
    expect(arabic).toContain('ثابت في هذا التقرير')
    expect(arabic).toContain('(الكل)')
  })
})

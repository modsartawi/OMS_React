import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { ITEM_COMPARE, POS_SAP_ITEM_COMPARE } from './console-fixtures'
import { emptyForm, runParameters, type FormState } from './console-model'
import type { ReportDefinition, ReportParameterSchema } from './api'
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

// Ticket 4837: the REAL item compare form (its definition as the BackOffice report declares it). With no store and no
// item list, Different only is drawn checked, disabled and locked, with the form's own copy (t()) and the report's
// reason, in English and in Arabic; it is sent on; and a list frees it.
describe('the POS-SAP item compare form (4837)', () => {
  const drawItem = (form: FormState = emptyForm(POS_SAP_ITEM_COMPARE), lng: 'en' | 'ar' = 'en') =>
    drawConsole(createElement(ParametersForm, { definition: POS_SAP_ITEM_COMPARE, form, onChange: () => {} }), lng)

  it('offers no fraction-items option and no source choice', () => {
    const order = [...drawItem().matchAll(/data-param="([^"]+)"/g)].map((m) => m[1])
    expect(order).toEqual(['period', 'stores', 'items', 'total', 'differentOnly'])
  })

  it('🔑 with no lists, Different only is drawn locked with the copy and the reason, in English', () => {
    const flag = block(drawItem(), 'differentOnly')
    const box = /<input[^>]*type="checkbox"[^>]*>/.exec(flag)?.[0] ?? ''
    expect(box).toContain('checked=""')
    expect(box).toContain('disabled=""')
    expect(flag).toMatch(/data-lock/)
    expect(flag).toContain('On, and locked:')
    expect(flag).toContain('No store or item list: every item by day would be millions of rows.')
    expect(block(drawItem(), 'total')).not.toMatch(/data-lock|disabled=""/)
  })

  it('🔑 ... and in Arabic', () => {
    const flag = block(drawItem(emptyForm(POS_SAP_ITEM_COMPARE), 'ar'), 'differentOnly')
    expect(flag).toMatch(/data-lock/)
    expect(flag).toContain('مفعّل ومقفل:')
    expect(flag).toContain('بدون قائمة فروع أو أصناف يكون التقرير ملايين الصفوف لكل صنف ويوم.')
    expect(flag).toContain('المختلف فقط')
  })

  it('sends it on while locked; a store or an item list frees it', () => {
    const empty = emptyForm(POS_SAP_ITEM_COMPARE)
    expect(runParameters(POS_SAP_ITEM_COMPARE, empty).differentOnly).toBe(true)
    for (const lists of [{ stores: 'P101', items: '' }, { stores: '', items: '101537' }]) {
      const form = { ...empty, lists }
      expect(block(drawItem(form), 'differentOnly')).not.toMatch(/data-lock|disabled=""/)
      expect(runParameters(POS_SAP_ITEM_COMPARE, form).differentOnly).toBe(false)
    }
  })
})

// BackOffice 4917: a flag can START TICKED (`defaultOn`) without being forced. POS-SAP quantity gaps declares Different
// only so: the form opens with it ticked, the user may untick it, and what the box shows is what is sent.
describe('a flag declared ticked (4917)', () => {
  const byKey = (key: string) => POS_SAP_ITEM_COMPARE.parameters.find((p) => p.key === key)!
  const differentOnly: ReportParameterSchema = {
    ...byKey('differentOnly'),
    label: { en: 'Different only (by day and store)', ar: 'المختلف فقط (حسب اليوم والفرع)' },
    forcedWhenEmpty: [],
    forcedReason: null,
    defaultOn: true,
  }
  const GAPS: ReportDefinition = {
    ...POS_SAP_ITEM_COMPARE,
    key: 'PosSapQuantityGapsReport',
    parameters: [byKey('period'), byKey('stores'), differentOnly],
  }
  const drawGaps = (form: FormState, lng: 'en' | 'ar') =>
    drawConsole(createElement(ParametersForm, { definition: GAPS, form, onChange: () => {} }), lng)
  const box = (html: string) => /<input[^>]*type="checkbox"[^>]*>/.exec(block(html, 'differentOnly'))?.[0] ?? ''

  for (const [lng, label] of [
    ['en', 'Different only (by day and store)'],
    ['ar', 'المختلف فقط (حسب اليوم والفرع)'],
  ] as const) {
    it(`🔑 is drawn ticked and can be unticked (${lng})`, () => {
      const opened = emptyForm(GAPS)
      const flag = block(drawGaps(opened, lng), 'differentOnly')
      expect(flag).toContain(label)
      expect(box(drawGaps(opened, lng))).toContain('checked=""')
      expect(flag).not.toMatch(/data-lock|data-forced|disabled=""/)
      expect(runParameters(GAPS, opened).differentOnly).toBe(true)

      const unticked = { ...opened, flags: { ...opened.flags, differentOnly: false } }
      expect(box(drawGaps(unticked, lng))).not.toContain('checked=""')
      expect(runParameters(GAPS, unticked).differentOnly).toBe(false)
    })
  }

  it('a flag without a declared default still opens unticked', () => {
    expect(emptyForm(POS_SAP_ITEM_COMPARE).flags.total).toBe(false)
  })
})

import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/core/api'
import { ERX_STATUS, ITEM_COMPARE, POS_SAP_ITEM_COMPARE } from './console-fixtures'
import { emptyForm, formProblems, pastedRowsRefusal, runParameters, type FormState, type PastedRowsRefusal } from './console-model'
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

  // oms 1088 (BackOffice spec 5005 walk, 2026-12-11): the dispense performance report REQUIRES its stores, yet the box
  // said "(all)" and "Empty means all", and the run was refused with "Name the stores for 'stores'".
  it('🔑 a required list never says "(all)" or "Empty means all"; empty it is marked required and refused here', () => {
    const required: ReportDefinition = {
      ...ITEM_COMPARE,
      parameters: ITEM_COMPARE.parameters.map((p) => (p.key === 'stores' ? { ...p, required: true } : p)),
    }
    const drawRequired = (form: FormState, lng: 'en' | 'ar' = 'en') =>
      drawConsole(
        createElement(ParametersForm, { definition: required, form, onChange: () => {}, problems: formProblems(required, form) }),
        lng,
      )
    const empty = block(drawRequired(emptyForm(required)), 'stores')
    expect(empty).not.toContain('(all)')
    expect(empty).not.toContain('Empty means all')
    expect(empty).toMatch(/data-list-count="required"[^>]*>\(required\)/)
    expect(empty).toContain('Name at least one code.')
    expect(formProblems(required, emptyForm(required))).toContainEqual({ key: 'stores', problem: 'noCodes' })

    const emptyAr = block(drawRequired(emptyForm(required), 'ar'), 'stores')
    expect(emptyAr).not.toContain('الفارغ يعني الكل')
    expect(emptyAr).toContain('(مطلوب)')

    const filled = { ...emptyForm(required), lists: { stores: '1001', items: '' } }
    expect(block(drawRequired(filled), 'stores')).toMatch(/data-list-count="1"[^>]*>1 code/)
    expect(formProblems(required, filled).filter((p) => p.key === 'stores')).toEqual([])
    // An optional list next to it still means all when empty.
    expect(block(drawRequired(filled), 'items')).toContain('Empty means all.')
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

// oms-react 1070 (BackOffice spec 5005): the pasted-rows kind joins the form; the kinds already there draw exactly as
// they did. The golden markup was captured from the form BEFORE 1070 touched it (both languages, every existing kind:
// a date range, two code lists, a forced flag, a free flag, a choice, constants, the waiting count).
describe('ParametersForm_ExistingKinds_Unchanged', () => {
  for (const lng of ['en', 'ar'] as const) {
    it(`🔑 draws the existing kinds byte for byte as before 1070 (${lng})`, async () => {
      const forms: FormState[] = [
        emptyForm(ITEM_COMPARE),
        { ...emptyForm(ITEM_COMPARE), lists: { stores: 'S001\nS002', items: '101537' }, choices: { source: 'SAP' } },
      ]
      const markup = forms
        .flatMap((form) => [
          drawConsole(createElement(ParametersForm, { definition: ITEM_COMPARE, form, onChange: () => {} }), lng),
          drawConsole(
            createElement(ParametersForm, {
              definition: POS_SAP_ITEM_COMPARE,
              form: emptyForm(POS_SAP_ITEM_COMPARE),
              onChange: () => {},
              problems: [{ key: 'period', problem: 'required' }],
            }),
            lng,
          ),
        ])
        .join('\n\n')
      await expect(markup).toMatchFileSnapshot(`./__snapshots__/existing-kinds.${lng}.html`)
    })
  }
})

// oms-react 1070: a report that asks for pasted rows (Erx status, BackOffice 5010) draws a paste box headed by its
// column labels, counts the rows live against the cap, sends the text as one string, and shows the server's per-row
// refusals against their lines.
describe('ParametersForm_PastedRows_ShowsColumnsAndCount', () => {
  const drawErx = (form: FormState, lng: 'en' | 'ar' = 'en', refusal: PastedRowsRefusal | null = null) =>
    drawConsole(createElement(ParametersForm, { definition: ERX_STATUS, form, onChange: () => {}, refusal }), lng)
  const pasted = (text: string): FormState => ({ ...emptyForm(ERX_STATUS), pasted: { pairs: text } })

  it('🔑 heads the paste box with the column labels, in English and Arabic', () => {
    const en = block(drawErx(emptyForm(ERX_STATUS)), 'pairs')
    expect(en).toMatch(/data-kind="pastedRows"/)
    expect(en).toMatch(/<textarea/)
    expect(en).toContain('Reference and patient id (paste from Excel)')
    const heads = [...en.matchAll(/data-column="([^"]+)"[^>]*>(?:<bdi>)?([^<]+)/g)].map((m) => [m[1], m[2]])
    expect(heads).toEqual([
      ['reference', 'Reference'],
      ['patientId', 'Patient id'],
    ])
    const ar = block(drawErx(emptyForm(ERX_STATUS), 'ar'), 'pairs')
    expect(ar).toContain('المرجع')
    expect(ar).toContain('هوية المريض')
    expect(ar).toContain('المرجع وهوية المريض (الصق من Excel)')
  })

  it('🔑 counts the pasted rows live against the cap (blank lines are not rows)', () => {
    expect(block(drawErx(emptyForm(ERX_STATUS)), 'pairs')).toMatch(/data-row-count="0"/)
    const two = block(drawErx(pasted('REF1\tPID1\n\nREF2\tPID2\n')), 'pairs')
    expect(two).toMatch(/data-row-count="2"/)
    expect(two).toContain('2 / 2,000')
    expect(two).not.toMatch(/data-over-cap/)
  })

  it('over the cap the count turns to a problem before the door', () => {
    const many = Array.from({ length: 2001 }, (_, i) => `R${i}\tP${i}`).join('\n')
    const html = block(drawErx(pasted(many)), 'pairs')
    expect(html).toMatch(/data-row-count="2001"/)
    expect(html).toMatch(/data-over-cap/)
    expect(formProblems(ERX_STATUS, pasted(many))).toEqual([{ key: 'pairs', problem: 'overCap' }])
    expect(formProblems(ERX_STATUS, pasted('R\tP'))).toEqual([])
    expect(formProblems(ERX_STATUS, pasted(' \n '))).toEqual([{ key: 'pairs', problem: 'noRows' }])
  })

  it('sends the paste as ONE string, as typed', () => {
    expect(runParameters(ERX_STATUS, pasted('REF1\tPID1\r\nREF2\tPID2'))).toEqual({ pairs: 'REF1\tPID1\r\nREF2\tPID2' })
  })

  it('the existing reports still open with no pasted rows', () => {
    expect(emptyForm(ITEM_COMPARE).pasted).toEqual({})
  })
})

describe('ParametersForm_PastedRows_ShowsServerRowErrors', () => {
  const refusal400 = (message: string, code: string, data: unknown) =>
    new ApiError('business', message, 400, [{ errorCode: code, internalErrorCode: '', errorMessage: message }], data)
  // The 400 `RPTJ-00004` refusal's `data`, exactly as BackOffice 5010 answers it.
  const DATA = {
    parameter: 'pairs',
    reason: 'malformedRows',
    maxRows: 2000,
    rowCount: 6,
    problems: [
      { row: 2, reason: 'columnCount', column: null, expected: 2, found: 1, message: 'row 2: 1 value(s), expected 2 (Reference, Patient id)' },
      { row: 4, reason: 'empty', column: 'patientId', expected: null, found: null, message: 'row 4: Patient id is empty' },
      { row: 6, reason: 'tooLong', column: 'reference', expected: 20, found: 24, message: 'row 6: Reference is longer than 20' },
    ],
  }
  const refused = refusal400('Erx status: 3 rows are malformed.', 'RPTJ-00004', DATA)
  const text = 'R1\tP1\nR2\nR3\tP3\nR4\t\n\nR6-123456789012345678901\tP6'
  const form: FormState = { ...emptyForm(ERX_STATUS), pasted: { pairs: text } }
  const drawErx = (lng: 'en' | 'ar', refusal: PastedRowsRefusal | null) =>
    drawConsole(createElement(ParametersForm, { definition: ERX_STATUS, form, onChange: () => {}, refusal }), lng)
  const lines = (html: string) => [...html.matchAll(/data-row-problem="(\d+)"/g)].map((m) => Number(m[1]))

  it('reads the refusal off the run error; anything else is not one', () => {
    const refusal = pastedRowsRefusal(refused)
    expect(refusal?.parameter).toBe('pairs')
    expect(refusal?.problems.map((p) => p.row)).toEqual([2, 4, 6])
    expect(pastedRowsRefusal(refusal400('x', 'RPTJ-00004', null))).toBeNull()
    expect(pastedRowsRefusal(refusal400('x', 'RPTJ-00001', DATA))).toBeNull()
    expect(pastedRowsRefusal(new Error('boom'))).toBeNull()
  })

  it('🔑 shows each refused row against its own line, in English', () => {
    // The values in a sentence are isolated (fsi); the words are read without the isolates.
    const html = block(drawErx('en', pastedRowsRefusal(refused)), 'pairs').replace(/[\u2068\u2069]/g, '')
    expect(lines(html)).toEqual([2, 4, 6])
    expect(html).toMatch(/data-row-problem="2"[\s\S]*Line[\s\S]*2[\s\S]*1 value\(s\), expected 2/)
    expect(html).toMatch(/data-row-problem="4"[\s\S]*Patient id[\s\S]*is empty/)
    expect(html).toMatch(/data-row-problem="6"[\s\S]*Reference[\s\S]*longer than[\s\S]*20/)
  })

  it('🔑 ... and in Arabic', () => {
    const html = block(drawErx('ar', pastedRowsRefusal(refused)), 'pairs')
    expect(lines(html)).toEqual([2, 4, 6])
    expect(html).toContain('السطر')
    expect(html).toContain('هوية المريض')
    expect(html).not.toContain('is empty')
  })

  it('an over-cap or empty refusal is said once, with no lines', () => {
    const overCap = pastedRowsRefusal(
      refusal400('m', 'RPTJ-00004', { ...DATA, reason: 'overCap', rowCount: 2400, problems: [] }),
    )
    const html = block(drawErx('en', overCap), 'pairs')
    expect(lines(html)).toEqual([])
    expect(html).toMatch(/data-refusal="overCap"[\s\S]*2,400 \/ 2,000/)
  })

  // Review O7: the count set into the refusal's sentence is isolated (FSI … PDI), in both languages.
  it('the refused-lines count is isolated in its sentence', () => {
    for (const lng of ['en', 'ar'] as const)
      expect(block(drawErx(lng, pastedRowsRefusal(refused)), 'pairs')).toMatch(/data-refusal="malformedRows"[\s\S]*?\u20683\u2069/)
  })

  it('no refusal draws no lines', () => {
    expect(lines(block(drawErx('en', null), 'pairs'))).toEqual([])
  })
})

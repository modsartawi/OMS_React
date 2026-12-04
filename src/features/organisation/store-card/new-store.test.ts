/**
 * BackOffice spec 4682, ticket 4691: a new store is created in one action - code, name, template store, planned open date,
 * the card's fields and the location - from the store card page, by the card editor only.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { emptyNewStore, newStoreBody, newStoreProblems, storeRowOutcome, templateOptions } from './new-store'
import NewStoreForm from './NewStoreForm'
import { drawCard } from './test-render'

const noop = () => {}
const stores = [
  { storeCode: 'P001', name: 'Dammam Main' },
  { storeCode: 'S101', name: 'Olaya Main' },
]

describe('new store form', () => {
  it('new store form', () => {
    const html = drawCard(createElement(NewStoreForm, { templates: stores, lists: [], saving: false, onCreate: noop, onCancel: noop, onAddListValue: noop }))
    for (const field of ['storeCode', 'templateStore', 'openDate', 'latitude', 'longitude'])
      expect([field, html.includes(`data-new-store="${field}"`)]).toEqual([field, true])
    expect(html).toContain('data-card-field="name"')
    expect(html).toContain('data-card-field="city"')
    expect(html).toMatch(/<option value="P001">/)
    expect(html).toContain('data-new-store-create')
    expect(html).toContain('Create the store')

    const ar = drawCard(createElement(NewStoreForm, { templates: stores, lists: [], saving: false, onCreate: noop, onCancel: noop, onAddListValue: noop }), 'ar')
    expect(ar).toContain('إنشاء الفرع')
  })

  it('says what is missing before the store can be created', () => {
    expect(newStoreProblems(emptyNewStore())).toEqual(['storeCode', 'name', 'templateStore', 'openDate'])

    const form = { ...emptyNewStore(), storeCode: 's 9', templateStore: 'P001', openDate: '2026-12-20', latitude: '24.7' }
    form.draft.name = 'Hittin'
    expect(newStoreProblems(form)).toEqual(['storeCodeInvalid', 'location'])

    expect(newStoreProblems({ ...form, storeCode: 'S901', latitude: '', longitude: '' })).toEqual([])
  })

  it('sends the code upper-cased, the open date, the point and only the card fields filled in', () => {
    const form = { ...emptyNewStore(), storeCode: ' s901 ', templateStore: 'P001', openDate: '2026-12-20', latitude: '24.713612', longitude: '46.6753' }
    form.draft.name = ' Hittin '
    form.draft.city = 'Riyadh'
    form.draft.wasfatyRefill = true

    expect(newStoreBody(form)).toEqual({
      storeCode: 'S901',
      templateStore: 'P001',
      openDate: '2026-12-20',
      latitude: 24.713612,
      longitude: 46.6753,
      card: { storeCode: 'S901', name: 'Hittin', city: 'Riyadh', wasfatyRefill: true },
    })
    expect(newStoreBody({ ...form, latitude: '', longitude: '' }).latitude).toBeNull()
  })

  it("takes only the sync console's store code format: exactly four letters or digits (review R5)", () => {
    const form = { ...emptyNewStore(), templateStore: 'P001', openDate: '2026-12-20' }
    form.draft.name = 'Hittin'
    for (const code of ['S901', 's901', 'P1A2']) expect([code, newStoreProblems({ ...form, storeCode: code })]).toEqual([code, []])
    for (const code of ['S90', 'S9012', 'S9-1', 'NEWSTORE01'])
      expect([code, newStoreProblems({ ...form, storeCode: code })]).toEqual([code, ['storeCodeInvalid']])
    const html = drawCard(createElement(NewStoreForm, { templates: stores, lists: [], saving: false, onCreate: noop, onCancel: noop, onAddListValue: noop }))
    expect(html).toMatch(/data-new-store="storeCode"[^>]*maxLength="4"|maxLength="4"[^>]*data-new-store="storeCode"/)
  })

  it('picks the template from the whole store master, by its own search (review R9)', () => {
    const many = Array.from({ length: 600 }, (_, i) => ({ storeCode: `C${String(i).padStart(3, '0')}`, name: `Store ${i}` }))
    many.push({ storeCode: 'Z999', name: 'Far Away' })
    expect(templateOptions(many, '', '')).toHaveLength(601)
    expect(templateOptions(many, 'far', '').map((s) => s.storeCode)).toEqual(['Z999'])
    expect(templateOptions(many, 'z99', '').map((s) => s.storeCode)).toEqual(['Z999'])
    expect(templateOptions(many, 'far', 'C001').map((s) => s.storeCode)).toEqual(['C001', 'Z999'])

    const html = drawCard(createElement(NewStoreForm, { templates: many, lists: [], saving: false, onCreate: noop, onCancel: noop, onAddListValue: noop }))
    expect(html).toContain('data-new-store="templateSearch"')
    expect(html).toMatch(/<option value="Z999">/)
  })

  it('tells whether OMS got the StoreArea row', () => {
    expect(storeRowOutcome({ storeRowMode: 'On', storeRowWritten: true, onSaveFailed: false })).toBe('written')
    expect(storeRowOutcome({ storeRowMode: 'Off', storeRowWritten: false, onSaveFailed: false })).toBe('reported')
    expect(storeRowOutcome({ storeRowMode: 'CompareOnly', storeRowWritten: false, onSaveFailed: false })).toBe('reported')
    expect(storeRowOutcome({ storeRowMode: '', storeRowWritten: false, onSaveFailed: true })).toBe('failed')
  })
})

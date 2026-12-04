/**
 * BackOffice spec 4682, ticket 4691: a new store is created in one action - code, name, template store, planned open date,
 * the card's fields and the location - from the store card page, by the card editor only.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { emptyNewStore, newStoreBody, newStoreProblems, storeRowOutcome } from './new-store'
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

  it('tells whether OMS got the StoreArea row', () => {
    expect(storeRowOutcome({ storeRowMode: 'On', storeRowWritten: true, onSaveFailed: false })).toBe('written')
    expect(storeRowOutcome({ storeRowMode: 'Off', storeRowWritten: false, onSaveFailed: false })).toBe('reported')
    expect(storeRowOutcome({ storeRowMode: 'CompareOnly', storeRowWritten: false, onSaveFailed: false })).toBe('reported')
    expect(storeRowOutcome({ storeRowMode: '', storeRowWritten: false, onSaveFailed: true })).toBe('failed')
  })
})

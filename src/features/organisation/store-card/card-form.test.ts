/**
 * BackOffice spec 4682, ticket 4685: the store card's form - the region area, editable for the card editor
 * (`StoreCard:02`), read-only for a viewer (`StoreCard:03` alone), in English and Arabic.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import CardForm from './CardForm'
import { card, drawCard } from './test-render'
import type { ListValue } from './card-fields'

const noop = () => {}
/** The region area's `<input>` tag. */
const inputOf = (html: string): string => html.match(/<input[^>]*>/)?.[0] ?? ''

describe('the store card form', () => {
  it('store card shows region area, read-only for a viewer', () => {
    const viewer = drawCard(createElement(CardForm, { card: card(), canEdit: false, onSave: noop, saving: false, lists: [], onAddListValue: noop }))
    expect(viewer).toContain('Al-Olaya')
    expect(viewer).toContain('Region area')
    expect(viewer).not.toContain('data-card-save')
    expect(inputOf(viewer)).toMatch(/readonly/i)
    expect(viewer).toContain('data-card-banner="viewer"')

    const editor = drawCard(createElement(CardForm, { card: card(), canEdit: true, onSave: noop, saving: false, lists: [], onAddListValue: noop }))
    expect(editor).toContain('data-card-save')
    expect(inputOf(editor)).not.toMatch(/readonly/i)
    expect(editor).not.toContain('data-card-banner="viewer"')
  })

  it('names a store with no card yet as read from OMS until its first save', () => {
    const html = drawCard(createElement(CardForm, { card: card({ hasCard: false }), canEdit: true, onSave: noop, saving: false, lists: [], onAddListValue: noop }))
    expect(html).toContain('data-card-unsaved')
  })

  it('draws in Arabic', () => {
    const html = drawCard(createElement(CardForm, { card: card(), canEdit: false, onSave: noop, saving: false, lists: [], onAddListValue: noop }), 'ar')
    expect(html).toContain('منطقة الإقليم')
    expect(html).toContain('Al-Olaya')
  })

  it('card form picks from lists and adds a value', () => {
    const lists: ListValue[] = [
      { kind: 'City', value: 'Riyadh', retired: false },
      { kind: 'City', value: 'Abha', retired: false },
      { kind: 'Network', value: 'NT0208', retired: false },
    ]
    const props = { card: card({ city: 'Riyadh', networkID: 'NT0208' }), lists, onSave: noop, onAddListValue: noop, saving: false }
    const editor = drawCard(createElement(CardForm, { ...props, canEdit: true }))
    const city = editor.match(/<select[^>]*data-card-field="city"[^>]*>.*?<\/select>/)?.[0] ?? ''
    expect(city).toContain('<option value="Abha">')
    expect(city).toMatch(/<option value="Riyadh" selected="">/)
    expect(editor).toContain('data-list-add="City"')
    expect(editor).toContain('data-list-add="Network"')
    expect(editor).toContain('Wasfaty refill')

    const viewer = drawCard(createElement(CardForm, { ...props, canEdit: false }))
    expect(viewer).not.toContain('data-list-add')
    expect(viewer).toMatch(/<select[^>]*data-card-field="city"[^>]*disabled=""/)
  })
})

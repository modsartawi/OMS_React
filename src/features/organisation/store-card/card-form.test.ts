/**
 * BackOffice spec 4682, ticket 4685: the store card's form - the region area, editable for the card editor
 * (`StoreCard:02`), read-only for a viewer (`StoreCard:03` alone), in English and Arabic.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import CardForm from './CardForm'
import { card, drawCard } from './test-render'

const noop = () => {}
/** The region area's `<input>` tag. */
const inputOf = (html: string): string => html.match(/<input[^>]*>/)?.[0] ?? ''

describe('the store card form', () => {
  it('store card shows region area, read-only for a viewer', () => {
    const viewer = drawCard(createElement(CardForm, { card: card(), canEdit: false, onSave: noop, saving: false }))
    expect(viewer).toContain('Al-Olaya')
    expect(viewer).toContain('Region area')
    expect(viewer).not.toContain('data-card-save')
    expect(inputOf(viewer)).toMatch(/readonly/i)
    expect(viewer).toContain('data-card-banner="viewer"')

    const editor = drawCard(createElement(CardForm, { card: card(), canEdit: true, onSave: noop, saving: false }))
    expect(editor).toContain('data-card-save')
    expect(inputOf(editor)).not.toMatch(/readonly/i)
    expect(editor).not.toContain('data-card-banner="viewer"')
  })

  it('names a store with no card yet as read from OMS until its first save', () => {
    const html = drawCard(createElement(CardForm, { card: card({ hasCard: false }), canEdit: true, onSave: noop, saving: false }))
    expect(html).toContain('data-card-unsaved')
  })

  it('draws in Arabic', () => {
    const html = drawCard(createElement(CardForm, { card: card(), canEdit: false, onSave: noop, saving: false }), 'ar')
    expect(html).toContain('منطقة الإقليم')
    expect(html).toContain('Al-Olaya')
  })
})

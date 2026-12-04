/**
 * BackOffice spec 4682, ticket 4686: the store card's field table and its managed lists - what a list picker offers, what
 * adding a value does, and what a save sends (only the changed fields).
 */
import { describe, expect, it } from 'vitest'
import { CARD_FIELDS, changesOf, draftOf, listOptions, newListValue, type ListValue } from './card-fields'
import { card } from './test-render'

const lists: ListValue[] = [
  { kind: 'City', value: 'Riyadh', retired: false },
  { kind: 'City', value: 'Abha', retired: false },
  { kind: 'City', value: 'Old Town', retired: true },
  { kind: 'Region', value: 'Riyadh', retired: false },
]

describe('the store card fields', () => {
  it('holds every card field once, the five lists on their fields', () => {
    const keys = CARD_FIELDS.map((f) => f.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(CARD_FIELDS.filter((f) => f.list).map((f) => [f.key, f.list])).toEqual([
      ['region', 'Region'],
      ['ksaRegion', 'KSARegion'],
      ['city', 'City'],
      ['networkID', 'Network'],
      ['storeType', 'StoreType'],
    ])
    expect(keys).toEqual(expect.arrayContaining(['name', 'address1', 'phone1', 'regionAreaName', 'wasfatyRefill', 'bmStore']))
  })

  it('a list offers its active values, sorted, and keeps the card value even when retired or unlisted', () => {
    expect(listOptions(lists, 'City', 'Riyadh')).toEqual([
      { value: 'Abha', retired: false },
      { value: 'Riyadh', retired: false },
    ])
    expect(listOptions(lists, 'City', 'Old Town')).toEqual([
      { value: 'Old Town', retired: true },
      { value: 'Abha', retired: false },
      { value: 'Riyadh', retired: false },
    ])
    expect(listOptions(lists, 'City', 'Jeddah')[0]).toEqual({ value: 'Jeddah', retired: false, unlisted: true })
    expect(listOptions(lists, 'City', '')).toHaveLength(2)
  })

  it('adding a value picks an existing one instead of a second spelling', () => {
    expect(newListValue(lists, 'City', '  riyadh ')).toEqual({ action: 'pick', value: 'Riyadh' })
    expect(newListValue(lists, 'City', 'Jeddah')).toEqual({ action: 'add', value: 'Jeddah' })
    expect(newListValue(lists, 'City', 'old town')).toEqual({ action: 'add', value: 'old town' })
    expect(newListValue(lists, 'City', '   ')).toEqual({ action: 'blank' })
  })

  it('a save sends only the fields that changed', () => {
    const c = card({ city: 'Riyadh', wasfatyRefill: false, phone1: '011' })
    const draft = { ...draftOf(c), city: 'Abha', wasfatyRefill: true, phone1: ' 011 ' }
    expect(changesOf(c, draft)).toEqual({ storeCode: 'S101', city: 'Abha', wasfatyRefill: true })
    expect(changesOf(c, draftOf(c))).toEqual({ storeCode: 'S101' })
  })
})

/**
 * BackOffice spec 4682, ticket 4687: the card's map pin and the typed latitude / longitude beside it are one point - a
 * drop or a click fills the two fields, two good typed numbers move the pin, and the save carries what both show.
 */
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { locationSave, pinEditable, pinOf, typedFrom, typedOf } from './location-pin'
import { LocationForm } from './LocationPin'
import { drawCard } from './test-render'

describe('the store card map pin', () => {
  it('pin and typed lat/long stay in step', () => {
    // A drop as Google reports it: more digits than a store's place needs. The fields show six decimals.
    const dropped = typedOf({ lat: 24.71361234567, lon: 46.67530049 })
    expect(dropped).toEqual({ lat: '24.713612', lng: '46.675300' })
    expect(pinOf(dropped)).toEqual({ lat: 24.713612, lon: 46.6753 })

    // Typed by hand: the pin follows two good numbers.
    expect(pinOf({ lat: ' 21.5 ', lng: '39.2' })).toEqual({ lat: 21.5, lon: 39.2 })

    // Half a point, out of range, not a number or (0, 0): no pin from the fields (the map keeps the last good one).
    for (const typed of [
      { lat: '24.7', lng: '' },
      { lat: '91', lng: '46' },
      { lat: '24', lng: '181' },
      { lat: '24,7', lng: '46.6' },
      { lat: '0', lng: '0' },
    ])
      expect([typed, pinOf(typed)]).toEqual([typed, null])

    // The store's saved point opens both; none opens empty fields and no pin.
    expect(typedFrom({ latitude: 26.208868, longitude: 50.18935 })).toEqual({ lat: '26.208868', lng: '50.189350' })
    expect(pinOf(typedFrom({ latitude: null, longitude: null }))).toBeNull()

    // The save carries the point both show, or nothing while the fields hold none.
    expect(locationSave('S101', dropped)).toEqual({ storeCode: 'S101', latitude: 24.713612, longitude: 46.6753 })
    expect(locationSave('S101', { lat: '24.7', lng: '' })).toBeNull()
  })
})

describe('the pin before the card owns StoreArea (review R2)', () => {
  const location = { storeCode: 'S101', latitude: 24.7, longitude: 46.6, maps: null }

  it('is read-only, with why, until the server takes a pin', () => {
    expect(pinEditable(true, { canSavePin: false })).toBe(false)
    expect(pinEditable(false, { canSavePin: true })).toBe(false)
    expect(pinEditable(true, { canSavePin: true })).toBe(true)

    const notYet = drawCard(createElement(LocationForm, { location: { ...location, canSavePin: false }, canEdit: true }))
    expect(notYet).not.toContain('data-location-save')
    expect(notYet).toContain('data-location-not-yet')
    expect(notYet).toContain('nightly StoreArea sync')
    expect(notYet).toMatch(/data-location-field="lat"[^>]*readOnly|readOnly[^>]*data-location-field="lat"/)

    const owned = drawCard(createElement(LocationForm, { location: { ...location, canSavePin: true }, canEdit: true }))
    expect(owned).toContain('data-location-save')
    expect(owned).not.toContain('data-location-not-yet')

    const ar = drawCard(createElement(LocationForm, { location: { ...location, canSavePin: false }, canEdit: true }), 'ar')
    expect(ar).toContain('المزامنة الليلية')
  })
})

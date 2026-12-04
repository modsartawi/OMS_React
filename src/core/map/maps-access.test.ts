/**
 * Review of oms 1016/1017 (W4): the analytics model's `maps` part is read by ONE parser in core — the analytics map chart
 * (`boards/wire` `readModel`) and the command center's kingdom map (`command-center/api` `mapsOf`) both use it.
 */
import { describe, expect, it } from 'vitest'
import { readMapsAccess } from './maps-access'

describe('readMapsAccess', () => {
  it('keeps a key and a map id; no key (or a blank one) is no part', () => {
    expect(readMapsAccess({ key: 'k', mapId: 'm' })).toEqual({ key: 'k', mapId: 'm' })
    expect(readMapsAccess({ key: 'k', mapId: '' })).toEqual({ key: 'k' })
    expect(readMapsAccess({ key: 'k', mapId: 7 })).toEqual({ key: 'k' })
    expect(readMapsAccess({ key: '  ' })).toBeNull()
    expect(readMapsAccess({ mapId: 'm' })).toBeNull()
    expect(readMapsAccess(null)).toBeNull()
    expect(readMapsAccess('k')).toBeNull()
  })
})

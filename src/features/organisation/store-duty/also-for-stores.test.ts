import { describe, expect, it } from 'vitest'
import { patchButtons, reachableStores, tickNone, tickPatch, toggleStore } from './also-for-stores'
import type { DutyPatchStores } from './wire'

const north: DutyPatchStores = { positionId: 'N', nameEn: 'Riyadh North', storeCodes: ['P101', 'P102', 'P103'] }
const east: DutyPatchStores = { positionId: 'E', nameEn: 'Riyadh East', storeCodes: ['P201', 'P202'] }

describe('AlsoForOtherStores_TicksAPatch', () => {
  it('ticks the whole patch except the current store', () => {
    expect([...tickPatch(new Set(), north, 'P101')].sort()).toEqual(['P102', 'P103'])
  })

  it('ticking the same patch again clears it, and leaves other ticks alone', () => {
    const once = tickPatch(new Set(['P201']), north, 'P101')
    expect([...tickPatch(once, north, 'P101')]).toEqual(['P201'])
  })

  it('a patch only partly ticked is completed, not cleared', () => {
    expect([...tickPatch(new Set(['P102']), north, 'P101')].sort()).toEqual(['P102', 'P103'])
  })

  it('"none" clears every tick', () => {
    expect(tickNone().size).toBe(0)
  })

  it('a single store toggles on and off', () => {
    const on = toggleStore(new Set(), 'P202')
    expect([...on]).toEqual(['P202'])
    expect(toggleStore(on, 'P202').size).toBe(0)
  })

  it('the buttons put the current store’s patch first, counting its other stores', () => {
    expect(patchButtons([east, north], 'P101')).toEqual([
      { patch: north, count: 2, own: true },
      { patch: east, count: 2, own: false },
    ])
  })

  it('the grid lists every store in reach once, except the current one, in code order', () => {
    const overlap: DutyPatchStores = { ...east, storeCodes: ['P202', 'P103'] }
    expect(reachableStores([north, overlap], 'P101')).toEqual(['P102', 'P103', 'P202'])
  })
})

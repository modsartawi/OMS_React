import { describe, expect, it } from 'vitest'
import { groupResults } from './search'
import { FIXTURE, store } from './test-render'
import type { OrgSearchResult } from './wire'

// Ticket 1001 Proof: the search drop-down groups its results stores / people / positions, in that fixed order, drops
// an empty group, and labels people and positions in the page's language.

const result: OrgSearchResult = {
  positions: [FIXTURE[0]], // Olaya
  people: [
    { personId: '4', employeeNumber: 'E4', nameEn: 'Huda Karim', nameAr: 'هدى كريم', jobTitle: 'Supervisor', seatPositionId: 'p-olaya', seatPositionNameEn: 'Olaya' },
    { personId: '9', employeeNumber: 'E9', nameEn: 'Nour Ali', nameAr: '', jobTitle: 'Clerk', seatPositionId: null, seatPositionNameEn: '' },
  ],
  stores: [store('P101', 'Olaya Main')],
}

describe('Search_GroupsResults', () => {
  it('groups in a fixed order — stores, people, positions — whatever order the answer lists them', () => {
    expect(groupResults(result, 'en').map((g) => g.group)).toEqual(['stores', 'people', 'positions'])
  })

  it('drops an empty group, and an empty answer gives no groups', () => {
    expect(groupResults({ ...result, people: [] }, 'en').map((g) => g.group)).toEqual(['stores', 'positions'])
    expect(groupResults({ stores: [], people: [], positions: [] }, 'en')).toEqual([])
  })

  it('labels each item: a store by code and name, a person and a position by their name in the language', () => {
    const [stores, people, positions] = groupResults(result, 'en')
    expect(stores.items).toEqual([{ kind: 'store', key: 'P101', code: 'P101', label: 'Olaya Main', focus: null, storeCode: 'P101' }])
    expect(people.items.map((i) => [i.label, i.code, i.focus])).toEqual([
      ['Huda Karim', 'E4', 'p-olaya'],
      ['Nour Ali', 'E9', null],
    ])
    expect(positions.items).toEqual([{ kind: 'position', key: 'p-olaya', code: null, label: 'Olaya', focus: 'p-olaya', storeCode: null }])
  })

  it('in Arabic, people and positions take the Arabic name, falling back to English where none is stored', () => {
    const [, people, positions] = groupResults(result, 'ar')
    expect(people.items.map((i) => i.label)).toEqual(['هدى كريم', 'Nour Ali'])
    expect(positions.items[0].label).toBe('Olaya AR')
  })
})

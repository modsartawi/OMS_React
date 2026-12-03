import { describe, expect, it } from 'vitest'
import { DELIVERY_FILTER_INPUTS, FILTER_INPUTS, appliedTextFilters, type TextFilters } from './filter-draft'

const applied: TextFilters = { type: 'QC', channel: '', city: 'Riyadh', region: 'Central', customerCity: '', store: '' }

describe('applying the text filters', () => {
  it('🚩 Apply on Deliveries leaves the Stores city and region at their applied values', () => {
    // A city typed on Stores and never applied is still in the draft when the tab switches.
    const draft: TextFilters = { ...applied, city: 'Jeddah', region: 'Western', customerCity: ' Al Khobar ', store: 'P001 ' }
    expect(appliedTextFilters(draft, applied, DELIVERY_FILTER_INPUTS)).toEqual({
      type: 'QC',
      channel: '',
      city: 'Riyadh',
      region: 'Central',
      customerCity: 'Al Khobar',
      store: 'P001',
    })
  })

  it('Apply on Stores leaves the customer city at its applied value', () => {
    const draft: TextFilters = { ...applied, city: ' Dammam', customerCity: 'Jeddah' }
    expect(appliedTextFilters(draft, { ...applied, customerCity: 'Abha' }, FILTER_INPUTS)).toEqual({
      ...applied,
      city: 'Dammam',
      customerCity: 'Abha',
    })
  })
})

/**
 * The scorecard's text-filter draft (ticket 543, oms 1011). Pure, pinned by `filter-draft.test.ts`.
 *
 * Each tab shows its own inputs: Stores and Staff the store's city and region, Deliveries the CUSTOMER's city and no
 * region. Applying writes only the inputs the tab shows; every other key keeps its applied value, so a city typed on
 * Stores and never applied is not slipped into the URL by an Apply on Deliveries.
 */
import type { ScorecardFilters } from './range'

export const FILTER_INPUTS = ['type', 'channel', 'city', 'region', 'store'] as const
/** The Deliveries tab's inputs (oms 1011): the CUSTOMER's city, and no region (the address carries none). */
export const DELIVERY_FILTER_INPUTS = ['type', 'channel', 'customerCity', 'store'] as const
export type TextFilterKey = (typeof FILTER_INPUTS)[number] | (typeof DELIVERY_FILTER_INPUTS)[number]
export type TextFilters = Pick<ScorecardFilters, TextFilterKey>

/** The text filters after an Apply: the shown inputs from the draft, trimmed; the hidden ones as applied. */
export function appliedTextFilters(draft: TextFilters, applied: TextFilters, inputs: readonly TextFilterKey[]): TextFilters {
  const next = textFiltersOf(applied)
  for (const key of inputs) next[key] = draft[key].trim()
  return next
}

export const textFiltersOf = (f: TextFilters): TextFilters => ({
  type: f.type,
  channel: f.channel,
  city: f.city,
  region: f.region,
  customerCity: f.customerCity,
  store: f.store,
})

export const BLANK_TEXT_FILTERS: TextFilters = { type: '', channel: '', city: '', region: '', customerCity: '', store: '' }

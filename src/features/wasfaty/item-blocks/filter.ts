/**
 * The item block list's filter (oms 1067), kept in the address: `?store=<store code>&item=<item number>`, so a link
 * reopens the same list. Trimmed and upper-cased as the door matches them (exactly, after trim + upper); `''` = all.
 */
export interface ItemBlockFilter {
  store: string
  item: string
}

const clean = (v: string | null) => (v ?? '').trim().toUpperCase()

export function filterFromParams(params: URLSearchParams): ItemBlockFilter {
  return { store: clean(params.get('store')), item: clean(params.get('item')) }
}

export function filterToParams(filter: ItemBlockFilter): URLSearchParams {
  const params = new URLSearchParams()
  if (filter.store) params.set('store', filter.store)
  if (filter.item) params.set('item', filter.item)
  return params
}

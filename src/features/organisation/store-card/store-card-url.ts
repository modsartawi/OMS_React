/**
 * The store card page's URL (BackOffice spec 4682, ticket 4685), pure: `?store=` (the open card) and `?q=` (the list's
 * search). Read with `@/core/ui/use-url-query`, so a link opens the same card.
 */
export interface StoreCardQuery {
  store: string | null
  q: string
}

export function storeCardQueryFromParams(params: URLSearchParams): StoreCardQuery {
  return { store: params.get('store') || null, q: params.get('q') ?? '' }
}

export function storeCardQueryToParams(q: StoreCardQuery): URLSearchParams {
  const p = new URLSearchParams()
  if (q.store) p.set('store', q.store)
  if (q.q) p.set('q', q.q)
  return p
}

/**
 * The find box's pure half (ticket 4509): which match a typed text or an address opens, and the reading it asks for.
 * The server ranks the matches (BO `PromotionSearchService`: exact, starts with, contains; a promotion number before its
 * bonus buys); the page takes them in its order.
 */
import type { PromotionFound, PromotionReadingRequest, PromotionSearchResult } from '@/core/models/promotion-performance'
import { subjectOf, type PpState } from '@/core/promotion-performance-routes'

/** The most matches the find box's list shows. */
export const MAX_SHOWN = 8

/** A match's identity in a list (its React key): kind, scope, key and a coupon's typed code - two codes of one coupon
 * template are two matches, and a bank campaign may share a key with a bonus buy. */
export const matchKey = (found: Pick<PromotionFound, 'kind' | 'scope' | 'key' | 'code'>): string =>
  [found.kind, found.scope, found.key, found.code ?? ''].join('|')

/** The match the Enter key opens: the server's first (its best). */
export const firstMatch = (result: PromotionSearchResult | undefined): PromotionFound | null => result?.matches[0] ?? null

/**
 * The match Enter opens: the first of the search for the text AS TYPED NOW (the list under the box trails it by the
 * debounce, so its first match can be an older text's). `search` is the query client's fetch, which answers from the
 * cache when the list already holds this text. Null when nothing is typed or nothing matches.
 */
export async function enterMatch(text: string, search: (text: string) => Promise<PromotionSearchResult>): Promise<PromotionFound | null> {
  const now = text.trim()
  return now ? firstMatch(await search(now)) : null
}

/**
 * The promotion the address names, from the search for its key: the match of the same kind, scope and key (case
 * ignored). Null when the masters hold none — a mistyped or retired code.
 */
export function openedOf(state: PpState, result: PromotionSearchResult | undefined): PromotionFound | null {
  const subject = subjectOf(state)
  if (!subject || !result) return null
  const key = subject.key.toUpperCase()
  return (
    result.matches.find((m) => m.scope === subject.scope && m.kind === subject.kind && m.key.toUpperCase() === key) ?? null
  )
}

/** The summary reading over the promotion's validity dates (the server stops at the last full day). 4516: a coupon's
 * single code (the address's `code`) rides along, so the coupon block comes back with that code expanded. */
export const readingRequestOf = (found: PromotionFound, code?: string): PromotionReadingRequest => ({
  kind: found.kind,
  key: found.key,
  scope: found.scope,
  reading: 'summary',
  from: found.validFrom,
  to: found.validTo,
  ...(code && found.kind === 'coupon' ? { code } : {}),
})

/** "Read as" is offered when the address names both a bonus buy and its promotion number (4447 decision 4). */
export const readAsOffered = (state: PpState): boolean => Boolean(state.bonusBuy && state.number)

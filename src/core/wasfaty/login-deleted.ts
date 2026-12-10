/**
 * Oms 1085 (BackOffice 5063): what a page does once the door has deleted a login — the same for a store and a pharmacist,
 * so it lives here once. Every page of the list is asked again (the login is gone from it), the deleted login's own read
 * is forgotten (reopening the code reads it afresh, never the cached "exists"), and a toast says "Deleted".
 *
 * Review of spec 5059: a login is cached under the code it was OPENED by (the address, any case) as well as the code the
 * door answers, so the reads are forgotten by code case-blind; an upload forgets every cached login (any row may have
 * changed it, and a form seeded from a stale read would save the old values back over the upload).
 */
import type { QueryClient } from '@tanstack/react-query'
import { notify } from '@/core/services/notify'

/** One page's cache: `logins` = the prefix every read of that page sits under, `list` = the list's own prefix within it. */
export interface LoginCacheKeys {
  logins: readonly unknown[]
  list: readonly unknown[]
}

const startsWith = (key: readonly unknown[], prefix: readonly unknown[]) => prefix.every((part, i) => key[i] === part)
const sameCode = (a: unknown, b: string) => typeof a === 'string' && a.trim().toUpperCase() === b.trim().toUpperCase()

/**
 * Forget the cached login reads (all of them, or only `codes`, case-blind) and ask every list page again. The list's own
 * reads are refreshed, never removed: the page on screen keeps its rows until the fresh answer lands.
 */
export function forgetLogins(client: QueryClient, keys: LoginCacheKeys, codes?: readonly string[]): void {
  client.removeQueries({
    queryKey: keys.logins,
    predicate: (q) =>
      !startsWith(q.queryKey, keys.list) &&
      q.queryKey.length === keys.logins.length + 1 &&
      (codes === undefined || codes.some((c) => sameCode(q.queryKey[keys.logins.length], c))),
  })
  void client.invalidateQueries({ queryKey: keys.list })
}

export function loginDeleted(client: QueryClient, keys: LoginCacheKeys, codes: readonly string[], toast: string): void {
  forgetLogins(client, keys, codes)
  notify.success(toast)
}

/** The delete found no login (`WFL-00006`: someone else deleted it): the same clean-up, and `toast` says so. */
export function loginGone(client: QueryClient, keys: LoginCacheKeys, code: string, toast: string): void {
  forgetLogins(client, keys, [code])
  notify.info(toast)
}

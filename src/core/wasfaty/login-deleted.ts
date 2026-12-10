/**
 * Oms 1085 (BackOffice 5063): what a page does once the door has deleted a login — the same for a store and a pharmacist,
 * so it lives here once. Every page of the list is asked again (the login is gone from it), the deleted login's own read
 * is forgotten (reopening the code reads it afresh, never the cached "exists"), and a toast says "Deleted".
 */
import type { QueryClient } from '@tanstack/react-query'
import { notify } from '@/core/services/notify'

export function loginDeleted(
  client: QueryClient,
  keys: { list: readonly unknown[]; login: readonly unknown[] },
  toast: string,
): void {
  client.removeQueries({ queryKey: keys.login, exact: true })
  void client.invalidateQueries({ queryKey: keys.list })
  notify.success(toast)
}

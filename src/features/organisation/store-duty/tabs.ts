/**
 * The duty page's tabs and its URL query (BackOffice spec 4456; F for oms 1003-1005). Pure.
 *
 * Store, Awaiting me, Missing and Calendar show for every duty viewer (`StoreDuty:03`, the page's own gate);
 * Administration only for the duty administrator (`StoreDuty:02`). `?tab=` is the open tab (no key for Store) and
 * `?store=` the picked store, read and written through `@/core/ui/use-url-query` with these two module-level functions.
 */
import { isDutyAdministrator } from '@/core/organisation/access'
import type { Permissions } from '@/core/permissions'

export const DUTY_TABS = ['store', 'awaiting', 'missing', 'calendar', 'administration'] as const
export type DutyTab = (typeof DUTY_TABS)[number]

export function visibleTabs(p: Permissions): DutyTab[] {
  return DUTY_TABS.filter((tab) => tab !== 'administration' || isDutyAdministrator(p))
}

/** The tab to open: the one asked for when it is visible, else Store. */
export function openTab(requested: DutyTab, visible: readonly DutyTab[]): DutyTab {
  return visible.includes(requested) ? requested : 'store'
}

export interface DutyQuery {
  tab: DutyTab
  /** The picked store code; null = none picked. */
  store: string | null
}

export function dutyQueryFromParams(params: URLSearchParams): DutyQuery {
  const tab = params.get('tab')
  const store = params.get('store')?.trim() || null
  return { tab: (DUTY_TABS as readonly (string | null)[]).includes(tab) ? (tab as DutyTab) : 'store', store }
}

export function dutyQueryToParams(query: DutyQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.tab !== 'store') params.set('tab', query.tab)
  if (query.store) params.set('store', query.store)
  return params
}

import { useUnopenedRuns } from '@/core/reporting/unopened'

/**
 * A count a menu leaf draws beside its label (BackOffice spec 4822, ticket 4831: My reports & exports' finished-but-
 * unopened runs). A leaf names its count by key (`ShellMenuItem.countKey`) rather than carrying a hook, so the menu
 * stays plain data; this maps the key to the store that keeps it. Zero draws nothing.
 */
export type MenuCountKey = 'reporting.unopened'

export function useMenuCount(key: MenuCountKey | undefined): number {
  const unopened = useUnopenedRuns((s) => s.count)
  return key === 'reporting.unopened' ? unopened : 0
}

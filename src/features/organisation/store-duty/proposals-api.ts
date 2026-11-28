/**
 * STUB owned by oms 1004 — the proposal doors (`StoreDutyWeb/Proposals*`, `Periods/Missing`, `Periods/Drafts`),
 * through `@/core/api`. F only fixes the two badge hooks the page shell calls; 1004 adds the calls and makes the hooks
 * read them (TanStack Query). Keep the hook names and return types: a count, or null for no badge (pending, failed, or
 * not applicable).
 */

/** The Awaiting me tab's badge: `DutyAwaitingMe.count`; null = no badge. */
export function useAwaitingCount(): number | null {
  return null
}

/** The Missing tab's badge: the stores still missing period hours; null = no badge. */
export function useMissingCount(): number | null {
  return null
}

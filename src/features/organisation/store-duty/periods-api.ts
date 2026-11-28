/**
 * STUB owned by oms 1005 — the calendar-period and chain doors (`StoreDutyWeb/Periods*`, `Chain`,
 * `Proposals/Administration`), through `@/core/api`. F only fixes the badge hook the page shell calls; 1005 adds the
 * calls and makes the hook read `Proposals/Administration`. Keep the name and return type.
 */

/**
 * The Administration tab's badge: the proposals stuck at the top. `enabled` is `isDutyAdministrator` — the door is
 * `StoreDuty:02`, so a non-administrator must never call it. null = no badge.
 */
export function useStuckCount(_enabled: boolean): number | null {
  return null
}

/**
 * The Decisions page's grants (oms 1057, BackOffice spec 4922, `BusinessDecisionGrants`), read off the one permissions
 * answer. Each tab has its own; the page opens with any of them. Not the security boundary: the server refuses.
 */
import type { Permissions } from '@/core/permissions'

/** `BusinessDecisions:01` — the reader's own decisions (Mine). */
export const canReadOwn = (p: Permissions): boolean => p.has('BusinessDecisions:01')

/** `BusinessDecisions:06` — the team's decisions with names (Team) and how each role uses the system (Usage). */
export const canReadTeam = (p: Permissions): boolean => p.has('BusinessDecisions:06')

/** `BusinessDecisions:05` — the monthly counts, no names (Month). */
export const canReadMonth = (p: Permissions): boolean => p.has('BusinessDecisions:05')

/** The menu leaf's and the page gate's one predicate: any of the three. */
export const canOpenDecisions = (p: Permissions): boolean => canReadOwn(p) || canReadTeam(p) || canReadMonth(p)

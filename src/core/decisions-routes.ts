/**
 * The Decisions page's route as a string (oms 1057, BackOffice spec 4922): the menu and any link build it from here,
 * never by importing the feature (`.claude/rules/feature-structure.md`). The open tab rides in `?tab=`.
 */

/** The page. */
export const DECISIONS_PATH = '/analytics/decisions'

/** The router's path (without the leading slash). */
export const DECISIONS_ROUTE = DECISIONS_PATH.slice(1)

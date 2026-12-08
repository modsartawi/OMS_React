/**
 * The Shoppers page's route as a string (oms 1059, BackOffice spec 4952): the menu and any link build it from here, never
 * by importing the feature (`.claude/rules/feature-structure.md`). The page language rides in `?lang=`.
 */

/** The page. */
export const SHOPPERS_PATH = '/analytics/shoppers'

/** The router's path (without the leading slash). */
export const SHOPPERS_ROUTE = SHOPPERS_PATH.slice(1)

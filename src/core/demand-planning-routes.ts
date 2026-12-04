/**
 * Demand planning's routes that another area links to (oms 1040, BackOffice spec 4717): the transfer Proposals page is
 * opened from the Unmet demand page (the store that can give an owed line) and from the command center's store profile
 * and Forecast & Supply cards. Built here, in core, because the command center never imports the demand-planning
 * feature (`.claude/rules/feature-structure.md`). The page itself is oms 1039: it registers `TRANSFER_PROPOSALS_PATH`
 * (without its leading slash) and reads the query keys below.
 */

/** The Proposals page (oms 1039). */
export const TRANSFER_PROPOSALS_PATH = "/demand-planning/transfers/proposals";

/** What the page opens on: one trip, or the day's trips narrowed to a store or a region (the trips route's own keys). */
export interface TransferProposalsTarget {
  /** `yyyy-MM-dd`; absent = today, the night's day. */
  day?: string;
  /** A store the trips give or take. */
  store?: string;
  /** The receiver's region. */
  region?: string;
  /** The trip to open (`tripId`). */
  trip?: string;
}

/** `/demand-planning/transfers/proposals?day=&store=&region=&trip=`, empty values left out. */
export function transferProposalsHref(
  target: TransferProposalsTarget = {},
): string {
  const query = new URLSearchParams();
  for (const key of ["day", "store", "region", "trip"] as const) {
    const value = target[key]?.trim();
    if (value) query.set(key, value);
  }
  const search = query.toString();
  return search
    ? `${TRANSFER_PROPOSALS_PATH}?${search}`
    : TRANSFER_PROPOSALS_PATH;
}

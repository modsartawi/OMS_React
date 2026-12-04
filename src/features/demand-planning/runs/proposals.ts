// oms 1039 (BackOffice spec 4717; routes 4749 trips, 4750 approval and DRS, 4752 dead stock): the transfer Proposals
// page's logic. Pure: no React, no `t` — the page turns the keys returned here into words.

import { ApiError, apiErrorCode } from "@/core/api";
import { transfersAbsent } from "@/core/demand-planning-transfers";
import type {
  TransferTrip,
  TransferTripDay,
  TransferTripLine,
} from "@/core/models/demand-planning-transfers";

/** The page's tabs: the two cases (each its own `case=` read), the approved trips followed to the receipt, and measured. */
export const PROPOSAL_TABS = [
  "shortage",
  "deadstock",
  "approved",
  "measured",
] as const;
export type ProposalTab = (typeof PROPOSAL_TABS)[number];

/** Approved by a person and followed since: the send and DRS's states. A trip a person refused is not among them. */
const FOLLOWED = new Set([
  "approved",
  "sent",
  "sendfailed",
  "waiting",
  "storerefused",
  "expired",
  "confirmed",
  "issued",
  "received",
]);

/** The trip was approved and is followed to the receipt. */
export const isFollowed = (trip: Pick<TransferTrip, "state">): boolean =>
  FOLLOWED.has(trip.state);

/**
 * The trips a tab lists. A case tab lists every trip of its case, decided ones too, so a trip decided while the page is
 * open stays where the reader saw it, now with its state. The approved tab lists the followed trips of both cases, the
 * latest decided first. The measured tab waits for BackOffice 4753.
 */
export function tabTrips(
  tab: ProposalTab,
  shortage: readonly TransferTrip[],
  deadstock: readonly TransferTrip[],
): TransferTrip[] {
  if (tab === "shortage") return [...shortage];
  if (tab === "deadstock") return [...deadstock];
  if (tab === "measured") return [];
  return [...shortage, ...deadstock]
    .filter(isFollowed)
    .sort((a, b) =>
      (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""),
    );
}

/**
 * Approve and Refuse show only for a reader holding `DemandPlanningTransfers:02`, on a trip the server says may be
 * decided (`canApprove`), still `proposed`, and never on a trip under the minimum — shown for information only.
 */
export function mayDecide(
  trip: Pick<TransferTrip, "canApprove" | "state" | "isBelowMinimum">,
  canApprove: boolean,
): boolean {
  return (
    canApprove &&
    trip.canApprove &&
    trip.state === "proposed" &&
    !trip.isBelowMinimum
  );
}

/** How a state is drawn: `ok` done, `warn` under way, `bad` stopped, `off` set aside, `info` waiting for a person. */
export type TripTone = "ok" | "warn" | "bad" | "off" | "info";

const TONES: Record<string, TripTone> = {
  proposed: "info",
  belowminimum: "off",
  refused: "off",
  approved: "warn",
  sent: "warn",
  waiting: "warn",
  confirmed: "warn",
  issued: "warn",
  received: "ok",
  sendfailed: "bad",
  storerefused: "bad",
  expired: "bad",
};

export interface TripStatus {
  /** A `TRIP_STATES` value, or `unknown`. */
  state: string;
  tone: TripTone;
  /** The words the reader must read with the state (a person's, DRS's or the store's), as the server sent them. */
  reason: string;
}

/** The trip's state and its reason: the refusal's, the send's, the store's, or the last send error while a retry may still take it. */
export function tripStatus(trip: TransferTrip): TripStatus {
  const tone = TONES[trip.state];
  if (!tone) return { state: "unknown", tone: "off", reason: "" };
  const reason =
    trip.state === "refused"
      ? trip.decisionReason
      : trip.state === "sendfailed"
        ? trip.sendError
        : trip.state === "storerefused"
          ? trip.storeRefusalReason
          : trip.state === "approved"
            ? trip.sendLastError
            : "";
  return { state: trip.state, tone, reason: (reason ?? "").trim() };
}

/** The DRS states by how far they got: the confirmed quantity from `confirmed`, the issued from `issued`, the received at `received`. */
const REACHED: Record<string, number> = { confirmed: 1, issued: 2, received: 3 };

export interface LineQuantities {
  proposed: number;
  /** null until the store confirmed. */
  confirmed: number | null;
  /** The store confirmed less than proposed: both are shown side by side. */
  lowered: boolean;
  issued: number | null;
  received: number | null;
}

/** A line's quantities as far as the trip's state has reached (the server's are 0 until then). */
export function lineQuantities(
  state: string,
  line: Pick<TransferTripLine, "qty" | "confirmedQty" | "issuedQty" | "receivedQty">,
): LineQuantities {
  const reached = REACHED[state] ?? 0;
  const confirmed = reached >= 1 ? (line.confirmedQty ?? 0) : null;
  return {
    proposed: line.qty,
    confirmed,
    lowered: confirmed !== null && confirmed < line.qty,
    issued: reached >= 2 ? (line.issuedQty ?? 0) : null,
    received: reached >= 3 ? (line.receivedQty ?? 0) : null,
  };
}

/** Why the server refused an approval or a refusal (BackOffice 4750's `DP-TRIP-*`), or `off` (404: the send switch). */
export type DecisionFailure =
  | "decided"
  | "notApprovable"
  | "notFound"
  | "reason"
  | "off"
  | "other";

const DECISION_CODES: Record<string, DecisionFailure> = {
  "DP-TRIP-DECIDED": "decided",
  "DP-TRIP-NOT-APPROVABLE": "notApprovable",
  "DP-TRIP-NOT-FOUND": "notFound",
  "DP-TRIP-REASON": "reason",
};

/**
 * The refusal's kind. `decided` means someone else decided the trip first: the page reads the trip again and shows it as
 * decided — it never sends the decision again. The code is the error line's, else the refusal's `data.code`.
 */
export function decisionFailure(err: unknown): DecisionFailure {
  if (transfersAbsent(err)) return "off";
  const data = err instanceof ApiError ? err.data : null;
  const code =
    apiErrorCode(err) ||
    (data && typeof data === "object" && "code" in data
      ? String((data as { code: unknown }).code)
      : "");
  return DECISION_CODES[code] ?? "other";
}

/** The most a refusal's reason may hold (BackOffice 4750: 1-200 characters). */
export const REFUSE_REASON_MAX = 200;

/** A refusal's reason is required, and at most 200 characters. */
export function refuseReasonError(reason: string): "required" | "tooLong" | null {
  const r = reason.trim();
  if (!r) return "required";
  return r.length > REFUSE_REASON_MAX ? "tooLong" : null;
}

/** What the page opens on (`/demand-planning/transfers/proposals?day=&store=&region=&trip=&tab=`, oms 1040's keys + the tab). */
export interface ProposalsTarget {
  /** `yyyy-MM-dd`; '' = today, the night's day. */
  day: string;
  store: string;
  region: string;
  /** The trip to open (`tripId`); ''. */
  trip: string;
  tab: ProposalTab;
}

export function proposalsTarget(params: URLSearchParams): ProposalsTarget {
  const get = (k: string) => (params.get(k) ?? "").trim();
  const day = get("day");
  const tab = get("tab");
  return {
    day: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "",
    store: get("store"),
    region: get("region"),
    trip: get("trip"),
    tab: (PROPOSAL_TABS as readonly string[]).includes(tab)
      ? (tab as ProposalTab)
      : "shortage",
  };
}

/** The tab a trip is on: approved once a person approved it, else its case's. */
export function tabOfTrip(trip: Pick<TransferTrip, "case" | "state">): ProposalTab {
  if (isFollowed(trip)) return "approved";
  return trip.case === "deadstock" ? "deadstock" : "shortage";
}

/** A tab's label figures: its trips and their lines. */
export function tabCount(trips: readonly Pick<TransferTrip, "rows">[]): {
  trips: number;
  lines: number;
} {
  return {
    trips: trips.length,
    lines: trips.reduce((n, t) => n + t.rows, 0),
  };
}

/** The day with the trip the server answered (after a decision, or a re-read) in place of the one listed; unchanged if not listed. */
export function withTrip(day: TransferTripDay, trip: TransferTrip): TransferTripDay {
  const at = day.trips.findIndex((t) => t.tripId === trip.tripId);
  if (at < 0) return day;
  const trips = [...day.trips];
  trips[at] = { ...trip, lines: trip.lines ?? trips[at].lines };
  return { ...day, trips };
}

// oms 1039 (BackOffice 4753): the Proposals page's measured tab — the share of each transfer the receiving store sold
// within eight weeks of its receipt — and the dead-stock switch the trips route now names. Pure: no React, no `t`.

import { transfersAbsent } from "@/core/demand-planning-transfers";
import type {
  MeasuredLine,
  TransferMeasured,
  TransferTripDay,
} from "@/core/models/demand-planning-transfers";

/**
 * The dead-stock tab says "switched off" when the trips day says the case is off (`deadStock: false`), or the read is
 * absent (404). A server too old to say (`deadStock` absent) is taken as on: its empty tab says only that there are none.
 */
export function deadStockOff(
  day: Pick<TransferTripDay, "deadStock"> | undefined,
  err: unknown,
): boolean {
  return transfersAbsent(err) || day?.deadStock === false;
}

/** A 0..1 share as a whole percentage (the words carry the `%`). */
export const percent = (share: number): string => String(Math.round(share * 100));

/**
 * What the newest measure week says went wrong: its error when it failed, or when it waits with one (the analytics could
 * not be read); `failed` for a failure with no words; '' otherwise.
 */
export function measureProblem(m: Pick<TransferMeasured, "status" | "error">): string {
  const error = (m.error ?? "").trim();
  if (m.status === "failed") return error || "failed";
  return m.status === "waiting" ? error : "";
}

/** The receiver sold more of the item in the window than the line brought (its share is capped at the whole line). */
export const soldBeyond = (line: Pick<MeasuredLine, "receivedQty" | "soldQty">): boolean =>
  line.soldQty > line.receivedQty;

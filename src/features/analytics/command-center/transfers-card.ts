// oms 1040 (BackOffice spec 4717, ticket 4754): the command center's two transfer cards — the store profile's (what the
// pharmacy is proposed to give and to receive) and the Forecast & Supply room's (the day's proposals, in total and by
// region). Pure: the figures are the server's; the page only links them to the Proposals page (oms 1039).

import { transferProposalsHref } from "@/core/demand-planning-routes";
import type {
  CcStoreTransferSide,
  CcStoreTransferTrip,
  CcStoreTransfers,
  CcTransferRegion,
  CcTransferRoom,
  CcTransferTotals,
} from "@/core/models/command-center";

/** The answer's day as the Proposals page's `day=` (`yyyy-MM-dd`). */
const dayOf = (day: string): string => (day ?? "").slice(0, 10);

const isEmpty = (t: CcTransferTotals): boolean =>
  t.trips === 0 && t.heldBack === 0;

export interface StoreTransferSideView extends CcStoreTransferSide {
  key: "gives" | "receives";
  proposals: (CcStoreTransferTrip & { href: string })[];
}

export interface StoreTransferCardView {
  sides: StoreTransferSideView[];
  /** The pharmacy's trips of the day on the Proposals page. */
  allHref: string;
  /** Nothing proposed either way, nothing held back. */
  empty: boolean;
}

export function storeTransferCard(
  answer: CcStoreTransfers,
): StoreTransferCardView {
  const day = dayOf(answer.day);
  const side = (
    key: "gives" | "receives",
    s: CcStoreTransferSide,
  ): StoreTransferSideView => ({
    ...s,
    key,
    proposals: (s.proposals ?? []).map((p) => ({
      ...p,
      href: transferProposalsHref({ day, trip: p.tripId }),
    })),
  });
  const sides = [
    side("gives", answer.gives),
    side("receives", answer.receives),
  ];
  return {
    sides,
    allHref: transferProposalsHref({ day, store: answer.store }),
    empty: sides.every(isEmpty),
  };
}

export interface RoomCardView {
  regions: (CcTransferRegion & { href: string })[];
  allHref: string;
  empty: boolean;
}

export function roomCard(answer: CcTransferRoom): RoomCardView {
  const day = dayOf(answer.day);
  return {
    regions: (answer.regions ?? []).map((r) => ({
      ...r,
      href: transferProposalsHref({ day, region: r.region }),
    })),
    allHref: transferProposalsHref({ day }),
    empty: isEmpty(answer),
  };
}
